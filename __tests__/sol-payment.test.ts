import { evalSolPayment } from "@/lib/sol-payment-core";

const TREASURY = "11111111111111111111111111111112";
const PRIZE_VAULT = "11111111111111111111111111111113";
const PAYER = "11111111111111111111111111111114";
const OTHER = "11111111111111111111111111111115";

const baseFacts = {
  treasury: TREASURY,
  prizeVault: PRIZE_VAULT,
  entryLamports: 100_000_000n,
  treasuryLamports: 10_000_000n,
  potLamports: 90_000_000n,
};

describe("evalSolPayment", () => {
  it("accepts a 0.1 SOL entry split 10% treasury / 90% prize vault", () => {
    const res = evalSolPayment({
      ...baseFacts,
      status: "success",
      from: PAYER,
      transfers: [
        { from: PAYER, to: TREASURY, lamports: 10_000_000n },
        { from: PAYER, to: PRIZE_VAULT, lamports: 90_000_000n },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.from).toBe(PAYER);
    expect(res.valueLamports).toBe("100000000");
    expect(res.treasuryLamports).toBe("10000000");
    expect(res.potLamports).toBe("90000000");
  });

  it("rejects when treasury allocation is missing", () => {
    const res = evalSolPayment({
      ...baseFacts,
      status: "success",
      from: PAYER,
      transfers: [{ from: PAYER, to: PRIZE_VAULT, lamports: 100_000_000n }],
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/treasury allocation underpaid/i);
  });

  it("rejects when prize vault allocation is underpaid", () => {
    const res = evalSolPayment({
      ...baseFacts,
      status: "success",
      from: PAYER,
      transfers: [
        { from: PAYER, to: TREASURY, lamports: 10_000_000n },
        { from: PAYER, to: PRIZE_VAULT, lamports: 89_000_000n },
      ],
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/prize pot allocation underpaid/i);
  });

  it("ignores transfers not sent by the payer", () => {
    const res = evalSolPayment({
      ...baseFacts,
      status: "success",
      from: PAYER,
      transfers: [
        { from: OTHER, to: TREASURY, lamports: 10_000_000n },
        { from: OTHER, to: PRIZE_VAULT, lamports: 90_000_000n },
      ],
    });
    expect(res.ok).toBe(false);
  });

  it("rejects failed transactions", () => {
    const res = evalSolPayment({
      ...baseFacts,
      status: "failed",
      from: PAYER,
      transfers: [
        { from: PAYER, to: TREASURY, lamports: 10_000_000n },
        { from: PAYER, to: PRIZE_VAULT, lamports: 90_000_000n },
      ],
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/status/i);
  });
});
