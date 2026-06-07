export const LAMPORTS_PER_SOL = 1_000_000_000n;
export const ENTRY_LAMPORTS = 100_000_000n;
export const MAX_TICKETS_PER_WALLET = 100;

export const TROPHY_VAULT_BPS = 9000;
export const CLUB_BPS = 1000;

export const FIRST_ASSIST_BPS = 100;
export const SECOND_ASSIST_BPS = 50;
export const THIRD_ASSIST_BPS = 25;
export const ASSIST_BPS = [FIRST_ASSIST_BPS, SECOND_ASSIST_BPS, THIRD_ASSIST_BPS] as const;

export interface TicketSplit {
  entryLamports: bigint;
  trophyVaultLamports: bigint;
  firstAssistLamports: bigint;
  secondAssistLamports: bigint;
  thirdAssistLamports: bigint;
  clubTreasuryLamports: bigint;
  totalAssistLamports: bigint;
}

export interface PurchaseValidationInput {
  currentTickets: number;
  requestedTickets: number;
}

export type ValidationResult = { ok: true } | { ok: false; reason: string };

function bpsAmount(lamports: bigint, bps: number): bigint {
  return (lamports * BigInt(bps)) / 10_000n;
}

/**
 * Football-only economy helper: one 0.1 SOL Match Ticket, 90% Trophy Vault,
 * 10% Club side, optional three Assist bonuses paid from the Club side.
 */
export function calculateTicketSplit(assistChain: ReadonlyArray<string | null | undefined>): TicketSplit {
  const trophyVaultLamports = bpsAmount(ENTRY_LAMPORTS, TROPHY_VAULT_BPS);
  const clubSideLamports = bpsAmount(ENTRY_LAMPORTS, CLUB_BPS);

  const firstAssistLamports = assistChain[0] ? bpsAmount(ENTRY_LAMPORTS, FIRST_ASSIST_BPS) : 0n;
  const secondAssistLamports = assistChain[1] ? bpsAmount(ENTRY_LAMPORTS, SECOND_ASSIST_BPS) : 0n;
  const thirdAssistLamports = assistChain[2] ? bpsAmount(ENTRY_LAMPORTS, THIRD_ASSIST_BPS) : 0n;
  const totalAssistLamports = firstAssistLamports + secondAssistLamports + thirdAssistLamports;

  return {
    entryLamports: ENTRY_LAMPORTS,
    trophyVaultLamports,
    firstAssistLamports,
    secondAssistLamports,
    thirdAssistLamports,
    clubTreasuryLamports: clubSideLamports - totalAssistLamports,
    totalAssistLamports,
  };
}

export function validateTicketPurchase(input: PurchaseValidationInput): ValidationResult {
  if (!Number.isInteger(input.currentTickets) || input.currentTickets < 0) {
    return { ok: false, reason: "invalid current Match Ticket count" };
  }
  if (!Number.isInteger(input.requestedTickets) || input.requestedTickets <= 0) {
    return { ok: false, reason: "requested Match Tickets must be positive" };
  }
  if (input.currentTickets + input.requestedTickets > MAX_TICKETS_PER_WALLET) {
    return { ok: false, reason: "max 100 Match Tickets per wallet" };
  }
  return { ok: true };
}

export type GoldenBootDrawResult<T> =
  | { ok: true; winningTicketIndex: number; winningTicket: T }
  | { ok: false; reason: string };

export function selectGoldenBootWinner<T>(input: {
  tickets: ReadonlyArray<T>;
  vrfRandomness: bigint;
}): GoldenBootDrawResult<T> {
  if (input.tickets.length === 0) {
    return { ok: false, reason: "no Match Tickets in Trophy Vault draw" };
  }
  if (input.vrfRandomness < 0n) {
    return { ok: false, reason: "invalid VRF randomness" };
  }
  const winningTicketIndex = Number(input.vrfRandomness % BigInt(input.tickets.length));
  return {
    ok: true,
    winningTicketIndex,
    winningTicket: input.tickets[winningTicketIndex],
  };
}
