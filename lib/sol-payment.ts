import { SystemProgram } from "@solana/web3.js";
import {
  connection,
  ENTRY_LAMPORTS,
  POT_LAMPORTS,
  PRIZE_VAULT,
  TREASURY,
  TREASURY_LAMPORTS,
} from "./chain";
import { FIRST_ASSIST_LAMPORTS } from "./referral";
import {
  evalSolPayment as evalSolPaymentCore,
  type SolPaymentResult,
  type TransferFacts,
} from "./sol-payment-core";

export type { SolPaymentResult } from "./sol-payment-core";

export function evalSolPayment(
  facts: Omit<TransferFacts, "treasury" | "prizeVault" | "entryLamports" | "treasuryLamports" | "potLamports">,
): SolPaymentResult {
  return evalSolPaymentCore({
    ...facts,
    treasury: TREASURY,
    prizeVault: PRIZE_VAULT,
    entryLamports: ENTRY_LAMPORTS,
    treasuryLamports: TREASURY_LAMPORTS,
    potLamports: POT_LAMPORTS,
  });
}

export async function verifySolPayment({
  signature,
  referrer,
}: {
  signature: string;
  referrer?: string | null;
}): Promise<SolPaymentResult> {
  const tx = await connection.getParsedTransaction(signature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 0,
  });
  if (!tx) return { ok: false, reason: "transaction not found" };

  const status = tx.meta?.err ? "failed" : "success";
  const payer = tx.transaction.message.accountKeys[0]?.pubkey.toBase58();
  const transfers: TransferFacts["transfers"] = [];

  for (const ix of tx.transaction.message.instructions) {
    if (!("parsed" in ix)) continue;
    if (!ix.programId.equals(SystemProgram.programId)) continue;
    const parsed = ix.parsed as {
      type?: string;
      info?: { source?: string; destination?: string; lamports?: number };
    };
    if (parsed.type !== "transfer" || !parsed.info?.source || !parsed.info.destination) {
      continue;
    }
    transfers.push({
      from: parsed.info.source,
      to: parsed.info.destination,
      lamports: BigInt(parsed.info.lamports ?? 0),
    });
  }

  return evalSolPayment({
    status,
    from: payer,
    transfers,
    referral: referrer ? { referrer, lamports: FIRST_ASSIST_LAMPORTS } : null,
  });
}
