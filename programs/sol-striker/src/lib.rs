use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("BxT3QqC5KFRPCYdb82j7fKF26SMhYKmviK2tBw2aaDET");

pub const ENTRY_LAMPORTS: u64 = 100_000_000;
pub const TROPHY_VAULT_LAMPORTS: u64 = 90_000_000;
pub const CLUB_SIDE_LAMPORTS: u64 = 10_000_000;
pub const FIRST_ASSIST_LAMPORTS: u64 = 1_000_000;
pub const SECOND_ASSIST_LAMPORTS: u64 = 500_000;
pub const THIRD_ASSIST_LAMPORTS: u64 = 250_000;
pub const MAX_TICKETS_PER_WALLET: u16 = 100;

#[program]
pub mod sol_striker {
    use super::*;

    pub fn create_tournament(
        ctx: Context<CreateTournament>,
        final_match_ends_at: i64,
        randomness_provider: Pubkey,
    ) -> Result<()> {
        require!(
            final_match_ends_at > Clock::get()?.unix_timestamp,
            StrikerError::FinalMatchInPast
        );

        let tournament = &mut ctx.accounts.tournament;
        tournament.authority = ctx.accounts.authority.key();
        tournament.club_treasury = ctx.accounts.club_treasury.key();
        tournament.randomness_provider = randomness_provider;
        tournament.final_match_ends_at = final_match_ends_at;
        tournament.status = TournamentStatus::Open;
        tournament.total_tickets = 0;
        tournament.trophy_vault_lamports = 0;
        tournament.winning_ticket_index = None;
        tournament.winner = None;
        tournament.bump = ctx.bumps.tournament;
        Ok(())
    }

    pub fn buy_match_ticket(ctx: Context<BuyMatchTicket>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            ctx.accounts.tournament.status == TournamentStatus::Open,
            StrikerError::TournamentNotOpen
        );
        require!(
            now < ctx.accounts.tournament.final_match_ends_at,
            StrikerError::FinalWhistlePassed
        );

        let tournament_key = ctx.accounts.tournament.key();
        let ticket_index = ctx.accounts.tournament.total_tickets;

        let wallet_stats = &ctx.accounts.wallet_stats;
        require!(
            wallet_stats.owner == ctx.accounts.striker.key(),
            StrikerError::InvalidWalletStats
        );
        require!(
            wallet_stats.tournament == tournament_key,
            StrikerError::InvalidWalletStats
        );
        require!(
            wallet_stats.tickets < MAX_TICKETS_PER_WALLET,
            StrikerError::MaxShotsReached
        );

        let ticket = &mut ctx.accounts.ticket;
        ticket.tournament = tournament_key;
        ticket.owner = ctx.accounts.striker.key();
        ticket.index = ticket_index;
        ticket.bump = ctx.bumps.ticket;

        transfer_from_striker(
            &ctx.accounts.striker,
            &ctx.accounts.tournament.to_account_info(),
            &ctx.accounts.system_program,
            TROPHY_VAULT_LAMPORTS,
        )?;

        pay_club_side(ctx.accounts.into_payments(), CLUB_SIDE_LAMPORTS)?;

        let wallet_stats = &mut ctx.accounts.wallet_stats;
        wallet_stats.tickets = next_wallet_ticket_count(wallet_stats.tickets)?;
        let tournament = &mut ctx.accounts.tournament;
        tournament.total_tickets = tournament
            .total_tickets
            .checked_add(1)
            .ok_or(StrikerError::MathOverflow)?;
        tournament.trophy_vault_lamports = tournament
            .trophy_vault_lamports
            .checked_add(TROPHY_VAULT_LAMPORTS)
            .ok_or(StrikerError::MathOverflow)?;

        emit!(MatchTicketBought {
            tournament: tournament.key(),
            striker: ctx.accounts.striker.key(),
            ticket_index,
            trophy_vault_lamports: TROPHY_VAULT_LAMPORTS,
            club_side_lamports: CLUB_SIDE_LAMPORTS,
            first_assist: ctx.accounts.first_assist.key(),
            second_assist: ctx.accounts.second_assist.key(),
            third_assist: ctx.accounts.third_assist.key(),
        });
        Ok(())
    }

    pub fn register_striker(ctx: Context<RegisterStriker>) -> Result<()> {
        let wallet_stats = &mut ctx.accounts.wallet_stats;
        wallet_stats.owner = ctx.accounts.striker.key();
        wallet_stats.tournament = ctx.accounts.tournament.key();
        wallet_stats.tickets = 0;
        wallet_stats.bump = ctx.bumps.wallet_stats;
        Ok(())
    }

    pub fn close_entries(ctx: Context<CloseEntries>) -> Result<()> {
        let tournament = &mut ctx.accounts.tournament;
        require!(
            tournament.status == TournamentStatus::Open,
            StrikerError::TournamentNotOpen
        );
        require!(
            Clock::get()?.unix_timestamp >= tournament.final_match_ends_at,
            StrikerError::FinalMatchNotOver
        );
        require!(tournament.total_tickets > 0, StrikerError::NoTickets);
        tournament.status = TournamentStatus::AwaitingVrf;
        emit!(FinalWhistle {
            tournament: tournament.key(),
            total_tickets: tournament.total_tickets
        });
        Ok(())
    }

    /// VRF-ready settlement boundary.
    /// The signer must be the configured randomness provider. In production this is the
    /// Switchboard/Pyth Entropy callback authority or a tiny adapter PDA controlled by it.
    pub fn settle_golden_boot(
        ctx: Context<SettleGoldenBoot>,
        vrf_randomness: [u8; 32],
    ) -> Result<()> {
        let tournament = &mut ctx.accounts.tournament;
        require!(
            tournament.status == TournamentStatus::AwaitingVrf,
            StrikerError::NotAwaitingVrf
        );
        require!(
            ctx.accounts.randomness_provider.key() == tournament.randomness_provider,
            StrikerError::InvalidRandomnessProvider
        );
        require!(tournament.total_tickets > 0, StrikerError::NoTickets);
        require!(
            ctx.accounts.winning_ticket.tournament == tournament.key(),
            StrikerError::InvalidWinningTicket
        );

        let random_u64 = u64::from_le_bytes(vrf_randomness[0..8].try_into().unwrap());
        let winning_ticket_index = random_u64 % tournament.total_tickets;
        require!(
            ctx.accounts.winning_ticket.index == winning_ticket_index,
            StrikerError::InvalidWinningTicket
        );
        require!(
            ctx.accounts.winning_ticket.owner == ctx.accounts.winner.key(),
            StrikerError::InvalidWinner
        );

        let payout = tournament.trophy_vault_lamports;
        require!(payout > 0, StrikerError::NoTrophyVault);

        tournament.trophy_vault_lamports = 0;
        tournament.winning_ticket_index = Some(winning_ticket_index);
        tournament.winner = Some(ctx.accounts.winner.key());
        tournament.status = TournamentStatus::Settled;

        let tournament_info = tournament.to_account_info();
        let winner_info = ctx.accounts.winner.to_account_info();
        **tournament_info.try_borrow_mut_lamports()? = tournament_info
            .lamports()
            .checked_sub(payout)
            .ok_or(StrikerError::MathOverflow)?;
        **winner_info.try_borrow_mut_lamports()? = winner_info
            .lamports()
            .checked_add(payout)
            .ok_or(StrikerError::MathOverflow)?;

        emit!(GoldenBootSettled {
            tournament: tournament.key(),
            winner: ctx.accounts.winner.key(),
            winning_ticket_index,
            trophy_vault_lamports: payout,
        });
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(final_match_ends_at: i64, randomness_provider: Pubkey)]
pub struct CreateTournament<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: public Club Treasury wallet receiving the Club side allocation.
    pub club_treasury: UncheckedAccount<'info>,
    #[account(
        init,
        payer = authority,
        space = 8 + Tournament::SPACE,
        seeds = [b"tournament", authority.key().as_ref(), &final_match_ends_at.to_le_bytes()],
        bump
    )]
    pub tournament: Account<'info, Tournament>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyMatchTicket<'info> {
    #[account(mut)]
    pub striker: Signer<'info>,
    #[account(mut)]
    pub tournament: Account<'info, Tournament>,
    #[account(
        mut,
        seeds = [b"wallet-stats", tournament.key().as_ref(), striker.key().as_ref()],
        bump
    )]
    pub wallet_stats: Account<'info, WalletStats>,
    #[account(
        init,
        payer = striker,
        space = 8 + Ticket::SPACE,
        seeds = [b"ticket", tournament.key().as_ref(), &tournament.total_tickets.to_le_bytes()],
        bump
    )]
    pub ticket: Account<'info, Ticket>,
    /// CHECK: First Assist recipient. If set equal to striker or zero-like sentinel, payout stays Club side.
    #[account(mut)]
    pub first_assist: UncheckedAccount<'info>,
    /// CHECK: Second Assist recipient. If invalid/missing, payout stays Club side.
    #[account(mut)]
    pub second_assist: UncheckedAccount<'info>,
    /// CHECK: Third Assist recipient. If invalid/missing, payout stays Club side.
    #[account(mut)]
    pub third_assist: UncheckedAccount<'info>,
    /// CHECK: Must match tournament Club Treasury.
    #[account(mut, address = tournament.club_treasury @ StrikerError::InvalidClubTreasury)]
    pub club_treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

impl<'info> BuyMatchTicket<'info> {
    fn into_payments(&self) -> AssistPayments<'_, 'info> {
        AssistPayments {
            striker: &self.striker,
            first_assist: &self.first_assist,
            second_assist: &self.second_assist,
            third_assist: &self.third_assist,
            club_treasury: &self.club_treasury,
            system_program: &self.system_program,
        }
    }
}

#[derive(Accounts)]
pub struct RegisterStriker<'info> {
    #[account(mut)]
    pub striker: Signer<'info>,
    pub tournament: Account<'info, Tournament>,
    #[account(
        init,
        payer = striker,
        space = 8 + WalletStats::SPACE,
        seeds = [b"wallet-stats", tournament.key().as_ref(), striker.key().as_ref()],
        bump
    )]
    pub wallet_stats: Account<'info, WalletStats>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CloseEntries<'info> {
    #[account(mut, has_one = authority)]
    pub tournament: Account<'info, Tournament>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct SettleGoldenBoot<'info> {
    #[account(mut)]
    pub tournament: Account<'info, Tournament>,
    pub randomness_provider: Signer<'info>,
    pub winning_ticket: Account<'info, Ticket>,
    /// CHECK: winner is checked against winning_ticket.owner and receives SOL.
    #[account(mut)]
    pub winner: UncheckedAccount<'info>,
}

struct AssistPayments<'a, 'info> {
    striker: &'a Signer<'info>,
    first_assist: &'a UncheckedAccount<'info>,
    second_assist: &'a UncheckedAccount<'info>,
    third_assist: &'a UncheckedAccount<'info>,
    club_treasury: &'a UncheckedAccount<'info>,
    system_program: &'a Program<'info, System>,
}

fn pay_club_side(payments: AssistPayments<'_, '_>, club_side_lamports: u64) -> Result<()> {
    let mut club_remainder = club_side_lamports;

    club_remainder = pay_assist_or_keep_club(
        payments.striker,
        payments.first_assist,
        payments.club_treasury,
        payments.system_program,
        FIRST_ASSIST_LAMPORTS,
        club_remainder,
    )?;
    club_remainder = pay_assist_or_keep_club(
        payments.striker,
        payments.second_assist,
        payments.club_treasury,
        payments.system_program,
        SECOND_ASSIST_LAMPORTS,
        club_remainder,
    )?;
    club_remainder = pay_assist_or_keep_club(
        payments.striker,
        payments.third_assist,
        payments.club_treasury,
        payments.system_program,
        THIRD_ASSIST_LAMPORTS,
        club_remainder,
    )?;

    transfer_from_striker(
        payments.striker,
        payments.club_treasury,
        payments.system_program,
        club_remainder,
    )?;
    Ok(())
}

fn pay_assist_or_keep_club<'info>(
    striker: &Signer<'info>,
    assist: &UncheckedAccount<'info>,
    club_treasury: &UncheckedAccount<'info>,
    system_program: &Program<'info, System>,
    assist_lamports: u64,
    club_remainder: u64,
) -> Result<u64> {
    if assist.key() != Pubkey::default()
        && assist.key() != striker.key()
        && assist.key() != club_treasury.key()
    {
        transfer_from_striker(striker, assist, system_program, assist_lamports)?;
        club_remainder
            .checked_sub(assist_lamports)
            .ok_or(StrikerError::MathOverflow.into())
    } else {
        Ok(club_remainder)
    }
}

fn transfer_from_striker<'info>(
    from: &Signer<'info>,
    to: &impl ToAccountInfo<'info>,
    system_program_account: &Program<'info, System>,
    lamports: u64,
) -> Result<()> {
    system_program::transfer(
        CpiContext::new(
            system_program_account.to_account_info(),
            system_program::Transfer {
                from: from.to_account_info(),
                to: to.to_account_info(),
            },
        ),
        lamports,
    )
}

fn next_wallet_ticket_count(current: u16) -> Result<u16> {
    require!(
        current < MAX_TICKETS_PER_WALLET,
        StrikerError::MaxShotsReached
    );
    current.checked_add(1).ok_or(StrikerError::MathOverflow.into())
}

#[account]
pub struct Tournament {
    pub authority: Pubkey,
    pub club_treasury: Pubkey,
    pub randomness_provider: Pubkey,
    pub final_match_ends_at: i64,
    pub status: TournamentStatus,
    pub total_tickets: u64,
    pub trophy_vault_lamports: u64,
    pub winning_ticket_index: Option<u64>,
    pub winner: Option<Pubkey>,
    pub bump: u8,
}

impl Tournament {
    pub const SPACE: usize = 32 + 32 + 32 + 8 + 1 + 8 + 8 + (1 + 8) + (1 + 32) + 1;
}

#[account]
pub struct WalletStats {
    pub owner: Pubkey,
    pub tournament: Pubkey,
    pub tickets: u16,
    pub bump: u8,
}

impl WalletStats {
    pub const SPACE: usize = 32 + 32 + 2 + 1;
}

#[account]
pub struct Ticket {
    pub tournament: Pubkey,
    pub owner: Pubkey,
    pub index: u64,
    pub bump: u8,
}

impl Ticket {
    pub const SPACE: usize = 32 + 32 + 8 + 1;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum TournamentStatus {
    Open,
    AwaitingVrf,
    Settled,
}

#[event]
pub struct MatchTicketBought {
    pub tournament: Pubkey,
    pub striker: Pubkey,
    pub ticket_index: u64,
    pub trophy_vault_lamports: u64,
    pub club_side_lamports: u64,
    pub first_assist: Pubkey,
    pub second_assist: Pubkey,
    pub third_assist: Pubkey,
}

#[event]
pub struct FinalWhistle {
    pub tournament: Pubkey,
    pub total_tickets: u64,
}

#[event]
pub struct GoldenBootSettled {
    pub tournament: Pubkey,
    pub winner: Pubkey,
    pub winning_ticket_index: u64,
    pub trophy_vault_lamports: u64,
}

#[error_code]
pub enum StrikerError {
    #[msg("final match must be in the future")]
    FinalMatchInPast,
    #[msg("tournament is not open")]
    TournamentNotOpen,
    #[msg("Final Whistle has already passed")]
    FinalWhistlePassed,
    #[msg("final match is not over yet")]
    FinalMatchNotOver,
    #[msg("max 100 shots on goal per wallet")]
    MaxShotsReached,
    #[msg("invalid wallet stats account")]
    InvalidWalletStats,
    #[msg("invalid Club Treasury")]
    InvalidClubTreasury,
    #[msg("not awaiting VRF")]
    NotAwaitingVrf,
    #[msg("invalid randomness provider")]
    InvalidRandomnessProvider,
    #[msg("invalid winning ticket")]
    InvalidWinningTicket,
    #[msg("invalid winner")]
    InvalidWinner,
    #[msg("no Match Tickets")]
    NoTickets,
    #[msg("no Trophy Vault")]
    NoTrophyVault,
    #[msg("math overflow")]
    MathOverflow,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wallet_stats_reaches_100_then_101_is_rejected_without_mutation() {
        let mut tickets = 0u16;
        for expected in 1..=MAX_TICKETS_PER_WALLET {
            tickets = next_wallet_ticket_count(tickets).expect("tickets 1..=100 should be allowed");
            assert_eq!(tickets, expected);
        }

        assert_eq!(tickets, MAX_TICKETS_PER_WALLET);
        let err = next_wallet_ticket_count(tickets).expect_err("ticket #101 must be rejected");
        assert_eq!(err, error!(StrikerError::MaxShotsReached));
        assert_eq!(tickets, MAX_TICKETS_PER_WALLET, "failed #101 must not mutate wallet_stats.tickets");
    }
}
