export interface SolPaymentResult {
  ok: boolean;
  from?: string;
  valueLamports?: string;
  treasuryLamports?: string;
  potLamports?: string;
  referralLamports?: string;
  referrer?: string;
  reason?: string;
}

export interface TransferFacts {
  status?: "success" | "failed" | string;
  from?: string;
  treasury: string;
  prizeVault: string;
  entryLamports: bigint;
  treasuryLamports: bigint;
  potLamports: bigint;
  referral?: { referrer: string; lamports: bigint } | null;
  transfers: Array<{ from: string; to: string; lamports: bigint }>;
}

function samePubkey(a: string, b: string): boolean {
  return a === b;
}

export function evalSolPayment(facts: TransferFacts): SolPaymentResult {
  if (facts.status !== "success") {
    return { ok: false, reason: `tx status ${facts.status ?? "unknown"}` };
  }
  if (!facts.from) return { ok: false, reason: "missing payer" };

  const fromTransfers = facts.transfers.filter((t) => samePubkey(t.from, facts.from!));
  const toTreasury = fromTransfers.reduce(
    (n, t) => (samePubkey(t.to, facts.treasury) ? n + t.lamports : n),
    0n,
  );
  const toPot = fromTransfers.reduce(
    (n, t) => (samePubkey(t.to, facts.prizeVault) ? n + t.lamports : n),
    0n,
  );
  const toReferral = facts.referral
    ? fromTransfers.reduce(
        (n, t) => (samePubkey(t.to, facts.referral!.referrer) ? n + t.lamports : n),
        0n,
      )
    : 0n;
  const requiredTreasury = facts.treasuryLamports - (facts.referral?.lamports ?? 0n);
  const total = toTreasury + toPot + toReferral;

  if (requiredTreasury < 0n) {
    return { ok: false, reason: "referral allocation exceeds treasury side" };
  }
  if (toTreasury < requiredTreasury) {
    return { ok: false, reason: "treasury allocation underpaid" };
  }
  if (facts.referral && toReferral < facts.referral.lamports) {
    return { ok: false, reason: "referral allocation underpaid" };
  }
  if (toPot < facts.potLamports) {
    return { ok: false, reason: "prize pot allocation underpaid" };
  }
  if (total < facts.entryLamports) return { ok: false, reason: "entry underpaid" };

  return {
    ok: true,
    from: facts.from,
    valueLamports: total.toString(),
    treasuryLamports: toTreasury.toString(),
    potLamports: toPot.toString(),
    referralLamports: toReferral.toString(),
    referrer: facts.referral?.referrer,
  };
}
