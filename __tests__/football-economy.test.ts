import {
  ASSIST_BPS,
  CLUB_BPS,
  ENTRY_LAMPORTS,
  MAX_TICKETS_PER_WALLET,
  TROPHY_VAULT_BPS,
  calculateTicketSplit,
  selectGoldenBootWinner,
  validateTicketPurchase,
} from "@/lib/football-economy";

const SOL = 1_000_000_000n;

describe("football ticket economy", () => {
  it("locks the Match Ticket economics", () => {
    expect(ENTRY_LAMPORTS).toBe(100_000_000n);
    expect(TROPHY_VAULT_BPS).toBe(9000);
    expect(CLUB_BPS).toBe(1000);
    expect(MAX_TICKETS_PER_WALLET).toBe(100);
    expect(ASSIST_BPS).toEqual([100, 50, 25]);
  });

  it("sends 90% of every Match Ticket to the Trophy Vault", () => {
    expect(calculateTicketSplit([])).toEqual({
      entryLamports: 100_000_000n,
      trophyVaultLamports: 90_000_000n,
      firstAssistLamports: 0n,
      secondAssistLamports: 0n,
      thirdAssistLamports: 0n,
      clubTreasuryLamports: 10_000_000n,
      totalAssistLamports: 0n,
    });
  });

  it("pays First/Second/Third Assist bonuses from the Club side only", () => {
    expect(calculateTicketSplit(["coach-a", "coach-b", "coach-c"])).toEqual({
      entryLamports: 100_000_000n,
      trophyVaultLamports: 90_000_000n,
      firstAssistLamports: 1_000_000n,
      secondAssistLamports: 500_000n,
      thirdAssistLamports: 250_000n,
      clubTreasuryLamports: 8_250_000n,
      totalAssistLamports: 1_750_000n,
    });
  });

  it("keeps missing Assist levels with the Club Treasury", () => {
    const split = calculateTicketSplit(["coach-a"]);
    expect(split.firstAssistLamports).toBe(1_000_000n);
    expect(split.secondAssistLamports).toBe(0n);
    expect(split.thirdAssistLamports).toBe(0n);
    expect(split.clubTreasuryLamports).toBe(9_000_000n);
    expect(split.trophyVaultLamports).toBe(90_000_000n);
  });

  it("enforces max 100 shots on goal per wallet", () => {
    expect(validateTicketPurchase({ currentTickets: 99, requestedTickets: 1 }).ok).toBe(true);
    expect(validateTicketPurchase({ currentTickets: 99, requestedTickets: 2 })).toEqual({
      ok: false,
      reason: "max 100 Match Tickets per wallet",
    });
  });

  it("rejects empty, negative, or oversized ticket buys", () => {
    expect(validateTicketPurchase({ currentTickets: 0, requestedTickets: 0 }).ok).toBe(false);
    expect(validateTicketPurchase({ currentTickets: 0, requestedTickets: -1 }).ok).toBe(false);
    expect(validateTicketPurchase({ currentTickets: 0, requestedTickets: 101 }).ok).toBe(false);
  });

  it("uses one VRF result to pick one Golden Boot ticket after Final Whistle", () => {
    const tickets = ["wallet-a#1", "wallet-b#1", "wallet-c#1", "wallet-d#1"];
    expect(selectGoldenBootWinner({ tickets, vrfRandomness: 6n })).toEqual({
      ok: true,
      winningTicketIndex: 2,
      winningTicket: "wallet-c#1",
    });
  });

  it("refuses Golden Boot draw before any Match Tickets exist", () => {
    expect(selectGoldenBootWinner({ tickets: [], vrfRandomness: 10n })).toEqual({
      ok: false,
      reason: "no Match Tickets in Trophy Vault draw",
    });
  });
});
