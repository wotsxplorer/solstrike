# Sol Striker Anchor security self-audit

Scope: report-only self-audit of `programs/sol-striker/src/lib.rs` plus the web/referral payment path around first-assist payouts. This is not a substitute for an external audit.

Guardrail: no mainnet execution was performed.

## Executive verdict

External audit before mainnet launch: **YES — strongly recommended.**

The core 0.1 SOL -> 0.09 Trophy Vault + 0.01 Club side math is simple and mostly clean. However, mainnet launch still has real fund/rules risks:

1. **High:** direct program callers can choose arbitrary assist recipients and divert Club-side rewards without off-chain referral attribution.
2. **High:** randomness trust model is signer-based; if the configured randomness provider is a hot wallet/admin, the winner can be chosen at will.
3. **Medium/High:** legacy parsed-transfer `/api/campaign/enter` and Anchor ticket-buy flow are separate payment models; running both on mainnet can create accounting/UX ambiguity.
4. **Medium:** no tournament-level cap or pause/emergency authority beyond time/status transitions.
5. **Medium:** settlement manually moves lamports from the tournament account; safe in the happy path, but it deserves external review around rent/lifecycle invariants.

## Findings

### 1. Arbitrary on-chain assist recipient can divert Club-side lamports

Severity: **High**

Relevant code:

- `BuyMatchTicket` accepts unchecked `first_assist`, `second_assist`, `third_assist` accounts.
- `pay_assist_or_keep_club` pays any assist account that is not default, not striker, and not Club Treasury.
- On-chain program does not know/refuse whether `first_assist` came from a valid referral attribution.

Impact:

- A user bypassing the web app can set `first_assist` to any other wallet and redirect `0.001 SOL` from Club side.
- They can also set second/third assist recipients and redirect additional Club-side amounts (`0.0005 + 0.00025 SOL`) if those are exposed/unused.
- Trophy Vault remains safe because assists only come from the Club side, but Club revenue/referral integrity can be gamed.

Recommended fix:

- If referral rewards must be permissioned, make referral attribution on-chain:
  - referral profile/attribution PDA signed/created by authority, or
  - server-signed Ed25519 instruction verification, or
  - remove on-chain assist payouts and pay referrals off-chain after verified attribution.
- If arbitrary assists are intentional, document it as a public protocol feature and remove claims that only valid Scout referrals earn it.
- Consider disabling second/third assist on mainnet until they have a clear attribution model.

### 2. Randomness provider can choose winner if not a real VRF/Entropy authority

Severity: **High / Critical if provider is a hot admin wallet**

Relevant code:

- `create_tournament` stores `randomness_provider` pubkey.
- `settle_golden_boot` only checks `ctx.accounts.randomness_provider.key() == tournament.randomness_provider`.
- Winner is `u64::from_le_bytes(vrf_randomness[0..8]) % tournament.total_tickets`.

Impact:

- If randomness provider is controlled by Groot/admin/server, that signer can submit arbitrary 32 bytes and choose any winning ticket by selecting the first 8 bytes modulo total tickets.
- This is direct winner manipulation and therefore direct user-fund risk.

Recommended fix:

- Mainnet must use a production VRF/Entropy integration where randomness is not chosen by the app operator.
- Prefer an audited adapter PDA that only forwards verified Switchboard/Pyth Entropy callbacks.
- Store and verify the external randomness request/sequence/commitment, not just an arbitrary signer.
- Do not launch with payer/admin as `randomness_provider`.

### 3. Legacy transfer verification and Anchor ticket buys are two different payment models

Severity: **Medium / High depending on launch flow**

Relevant code:

- Anchor `buy_match_ticket` puts `0.09 SOL` inside the tournament PDA and pays Club/assist recipients directly.
- `/api/campaign/enter` verifies parsed SystemProgram transfers to `PRIZE_VAULT_PUBKEY` and `TREASURY_PUBKEY`, then separately calls `registerTicketsOnChain`.

Impact:

- Users can potentially enter via a legacy transfer path that is not the same as Anchor `buy_match_ticket` economics/accounting.
- Operators may reconcile two ledgers: DB entries/local store vs tournament PDA/tickets.
- If both are live, launch accounting and winner eligibility can become ambiguous.

Recommended fix:

- Pick one canonical mainnet flow.
- Recommended: Anchor ticket buy is canonical. Disable/gate legacy `/api/campaign/enter` for mainnet or make it explicitly devnet/preview-only.
- If legacy remains, document exactly how its `PRIZE_VAULT_PUBKEY` maps to Trophy Vault and ensure it cannot mint/register tickets without exact on-chain program state alignment.

### 4. Payout arithmetic uses fixed integer lamports — no rounding issue found

Severity: **Low**

Relevant code:

- `ENTRY_LAMPORTS = 100_000_000`
- `TROPHY_VAULT_LAMPORTS = 90_000_000`
- `CLUB_SIDE_LAMPORTS = 10_000_000`
- `FIRST_ASSIST_LAMPORTS = 1_000_000`
- `SECOND_ASSIST_LAMPORTS = 500_000`
- `THIRD_ASSIST_LAMPORTS = 250_000`

Assessment:

- Values are fixed integers, so no percentage rounding occurs on-chain.
- `pay_club_side` subtracts assist amounts from Club side and transfers remainder.
- `checked_sub`/`checked_add` are used where arithmetic could overflow/underflow.
- Current max total assist payout is `1_750_000`, less than `10_000_000` Club side.

Recommended fix:

- Add a compile-time/unit invariant test: first + second + third assists <= Club side; Trophy + Club == Entry.
- Keep API/env economics locked to deployed program constants.

### 5. Max-ticket cap is per wallet only; no tournament-wide cap

Severity: **Medium**

Relevant code:

- `MAX_TICKETS_PER_WALLET = 100`
- `wallet_stats.tickets < MAX_TICKETS_PER_WALLET`
- no maximum check on `tournament.total_tickets`

Impact:

- A single wallet is capped at 100.
- There is no global tournament cap. If launch expects a fixed maximum supply/pot size, this program does not enforce it.
- Sybil wallets can bypass per-wallet cap.

Recommended fix:

- If the product needs a tournament hard cap, add `max_tickets` to `Tournament` and enforce `tournament.total_tickets < max_tickets`.
- If sybil resistance matters, cap at profile/KYC/referral/session layer or accept that on-chain per-wallet cap is not sybil resistant.

### 6. Max-ticket cap enforcement order is mostly safe

Severity: **Low**

Assessment:

- Cap is checked before transfers.
- `next_wallet_ticket_count` rechecks cap before mutating.
- Deterministic unit test proves tickets 1..=100 increment and ticket #101 rejects without mutation.
- Because Solana transactions are atomic, failed #101 should not keep partial transfers or initialized ticket accounts.

Recommended fix:

- Keep the deterministic unit test.
- Add a program-test/LiteSVM integration test when tooling is available to prove atomic rollback at runtime, not just helper logic.

### 7. PDA seeds are deterministic and mostly correct

Severity: **Low / Medium for UX collisions**

Relevant seeds:

- Tournament: `["tournament", authority, final_match_ends_at_i64_le]`
- Wallet stats: `["wallet-stats", tournament, striker]`
- Ticket: `["ticket", tournament, tournament.total_tickets_u64_le]`

Assessment:

- Wallet stats and ticket accounts are bound to tournament.
- Ticket PDA uses current `tournament.total_tickets`, so sequential indexes are deterministic.
- Concurrent purchases racing for the same ticket index should cause one account init to fail rather than double-issue a ticket.

Risks:

- Tournament seed can collide if same authority creates two tournaments with identical final timestamp.
- Ticket PDA derivation depends on client passing the PDA that matches current total tickets; stale clients will fail, which is acceptable but can hurt UX during heavy traffic.

Recommended fix:

- Add a tournament nonce/id seed or store multiple campaigns with explicit campaign id if multiple same-close tournaments are possible.
- Client should refetch tournament state immediately before building a ticket tx.

### 8. Ticket ownership validation at settlement is good

Severity: **Low**

Relevant checks:

- `winning_ticket.tournament == tournament.key()`
- computed `winning_ticket_index == winning_ticket.index`
- `winning_ticket.owner == winner.key()`

Assessment:

- A malicious settler cannot pass someone else’s account as winner unless it matches the winning ticket owner.
- Winning ticket account is typed as `Account<Ticket>`, so discriminator/deserialization is enforced.

Recommended fix:

- Add program-test coverage for invalid winning ticket index, invalid tournament, and invalid winner.

### 9. Close authority check is good but operationally centralized

Severity: **Low / Medium operational risk**

Relevant code:

- `CloseEntries` uses `#[account(mut, has_one = authority)]`.
- Requires final time passed and at least one ticket.

Assessment:

- Only tournament authority can close entries.
- If authority key is lost/offline, tournament cannot progress to settlement.
- If authority is a hot wallet, operational compromise can close promptly after time; not enough to steal funds alone, but still sensitive.

Recommended fix:

- Use a multisig/timelock or clearly documented launch authority ops key.
- Add monitoring/backup plan for close transaction.

### 10. Settlement authority check is signer-only, not callback-proof

Severity: **High**

This overlaps with Finding 2 but deserves separate emphasis: `randomness_provider` is just a signer. There is no proof that the bytes supplied came from a VRF request associated with this tournament.

Recommended fix:

- Store randomness request account/id on tournament.
- Verify callback account/sequence and consume randomness exactly once.
- Use an audited provider integration before mainnet.

### 11. Manual lamport movement from tournament account deserves external review

Severity: **Medium**

Relevant code:

```rust
**tournament_info.try_borrow_mut_lamports()? = tournament_info.lamports().checked_sub(payout)?;
**winner_info.try_borrow_mut_lamports()? = winner_info.lamports().checked_add(payout)?;
```

Assessment:

- Program-owned accounts can transfer lamports by direct mutation.
- Payout equals tracked `trophy_vault_lamports`, which is incremented only after successful transfer into tournament.
- In normal flow, tournament rent remains because payout excludes initial rent.

Risks:

- Direct lamport mutation is easy to get wrong and should be externally reviewed.
- If future changes add withdrawals/refunds/fees, tracked amount vs actual lamports can diverge.

Recommended fix:

- Add invariant before settlement: `tournament_info.lamports() >= payout + Rent::get()?.minimum_balance(8 + Tournament::SPACE)` if the account must remain rent-exempt.
- Add tests for rent remaining after settlement.
- Consider closing tournament account after final archival if desired, with explicit destination and rules.

### 12. No emergency pause/refund/cancel path

Severity: **Medium**

Impact:

- If VRF provider fails, authority key is lost, or a bug is found after tickets are sold, there is no on-chain refund/cancel/escape hatch.
- Funds remain in tournament PDA until valid settlement.

Recommended fix:

- Add audited emergency states before mainnet:
  - pause buys before close time,
  - cancel/refund all tickets under strict multisig/time-lock conditions,
  - rotate randomness provider before settlement under controlled rules.

### 13. Off-chain referral attribution persistence is not mainnet-grade unless Supabase is required

Severity: **Medium**

Relevant path:

- Local JSON fallback works for devnet/preview.
- Mainnet needs durable DB for referral profiles/attributions/rewards.

Impact:

- Local file fallback on serverless/multi-instance production can lose or fork attribution.
- Duplicate/replayed reward accounting can happen if multiple instances write independent local files.

Recommended fix:

- Require Supabase/Postgres in production mainnet; fail closed if missing.
- Enforce unique constraints on buyer attribution and tx hash rewards.
- Run `supabase/migrations/0005_referrals.sql` and verify RLS/service-role boundaries.

### 14. Parsed payment verifier accepts overpayment

Severity: **Low / Medium UX/accounting**

Relevant code:

- `evalSolPayment` checks required allocations are at least minimum and total is at least entry amount.

Impact:

- A user who overpays still gets one ticket; excess is not refunded.
- This is not a theft vector by the app, but can cause user disputes.

Recommended fix:

- Decide policy. For strict economics, require exact total/allocations for legacy transfer path.
- If overpayment remains accepted, show explicit warning and record exact amount.

### 15. Client/env mismatch can cause false quotes or failed txs

Severity: **Medium**

Impact:

- If env `TREASURY_PUBKEY`, `NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID`, `NEXT_PUBLIC_SOL_STRIKER_TOURNAMENT`, or `SOLANA_RPC_URL` mismatch the deployed tournament, users can build transactions that fail or pay/verify against wrong accounts.

Recommended fix:

- Add startup health check endpoint that fetches configured tournament and asserts:
  - program account executable,
  - tournament exists,
  - tournament.club_treasury == env `TREASURY_PUBKEY`,
  - cluster/rpc expected,
  - tournament status Open before launch.

## Positive findings

- Trophy Vault amount is exact fixed lamports; no floating point on-chain.
- Club treasury is constrained to `tournament.club_treasury` in the Anchor account validation.
- Self-assist and Club-as-assist are not paid as referral; amounts stay Club side.
- Ticket owner and index are stored on-chain and checked at settlement.
- Close requires authority and final time passed.
- Settlement status transition prevents double settlement.
- Deterministic unit test now proves wallet cap helper behavior for ticket #101.

## Recommended pre-mainnet remediation order

1. **Must fix before real funds:** integrate real VRF/Entropy callback verification; do not use admin wallet randomness.
2. **Must decide before launch:** canonicalize payment flow. Prefer Anchor ticket buys only; disable/gate legacy parsed-transfer entry path on mainnet.
3. **Must fix or explicitly accept:** arbitrary assist recipients can claim Club-side referral payout. Add on-chain referral authorization or document it as permissionless assist routing.
4. **Should fix:** add startup mainnet config health check.
5. **Should fix:** add emergency pause/cancel/refund/rotate-randomness design or consciously launch without it.
6. **Should fix:** add program-test/LiteSVM tests for cap rollback, invalid settlement accounts, and rent invariants.
7. **Should require:** Supabase/Postgres on production; fail closed if DB missing.

## Bottom line

The current program is strong enough for devnet demos and economics proof. It is **not yet something I would launch with public mainnet funds without an external Anchor/Solana audit**, mainly because randomness and referral authorization are launch-critical trust/funds issues.
