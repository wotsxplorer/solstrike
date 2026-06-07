import { evalSolPayment } from "@/lib/sol-payment-core";

test("legacy payment smoke test migrated to Solana evaluator", () => {
  const payer = "11111111111111111111111111111114";
  const res = evalSolPayment({
    status: "success",
    from: payer,
    treasury: "11111111111111111111111111111112",
    prizeVault: "11111111111111111111111111111113",
    entryLamports: 100_000_000n,
    treasuryLamports: 10_000_000n,
    potLamports: 90_000_000n,
    transfers: [
      { from: payer, to: "11111111111111111111111111111112", lamports: 10_000_000n },
      { from: payer, to: "11111111111111111111111111111113", lamports: 90_000_000n },
    ],
  });
  expect(res.ok).toBe(true);
});
