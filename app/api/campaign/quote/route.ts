import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  CHAIN_ID,
  ENTRY_LAMPORTS,
  ENTRY_SOL,
  POT_BPS,
  POT_LAMPORTS,
  PRIZE_VAULT,
  SOLANA_CLUSTER,
  SOLANA_RPC_URL,
  TREASURY,
  TREASURY_BPS,
  TREASURY_LAMPORTS,
  connection,
} from "@/lib/chain";
import { REFERRAL_COOKIE } from "@/lib/referral";
import { readSession } from "@/lib/session";
import { getLocalReferralForBuyer } from "@/lib/local-referral-store";

export const dynamic = "force-dynamic";

/** GET /api/campaign/quote — fixed 0.1 SOL entry split 10% treasury / 90% prize vault. */
export async function GET() {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  const attribution = session ? await getLocalReferralForBuyer(session.wallet) : null;
  const hasReferralCookie = Boolean(cookies().get(REFERRAL_COOKIE)?.value);

  return NextResponse.json({
    chainId: CHAIN_ID,
    cluster: SOLANA_CLUSTER,
    entrySol: ENTRY_SOL,
    valueLamports: ENTRY_LAMPORTS.toString(),
    treasury: TREASURY,
    treasuryBps: TREASURY_BPS,
    treasuryLamports: TREASURY_LAMPORTS.toString(),
    prizeVault: PRIZE_VAULT,
    potBps: POT_BPS,
    potLamports: POT_LAMPORTS.toString(),
    rpcUrl: SOLANA_RPC_URL,
    tournament: process.env.NEXT_PUBLIC_SOL_STRIKER_TOURNAMENT ?? null,
    firstAssist: attribution?.referrerWallet ?? null,
    firstAssistCode: attribution?.code ?? null,
    referralPending: hasReferralCookie && !attribution,
    secondAssist: process.env.NEXT_PUBLIC_SECOND_ASSIST_PUBKEY ?? null,
    thirdAssist: process.env.NEXT_PUBLIC_THIRD_ASSIST_PUBKEY ?? null,
    blockhash,
    lastValidBlockHeight,
  });
}
