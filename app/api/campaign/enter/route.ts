import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CHAIN_ID, ENTRY_LAMPORTS } from "@/lib/chain";
import { verifySolPayment } from "@/lib/sol-payment";
import { readSession } from "@/lib/session";
import { getServiceClient } from "@/lib/supabase";
import { grantEntryRewards } from "@/lib/economy-db";
import { recordLocalCampaignEntry } from "@/lib/local-campaign-store";
import { registerTicketsOnChain } from "@/lib/raffle-registry";
import { getLocalReferralForBuyer, recordLocalReferralReward } from "@/lib/local-referral-store";

export const dynamic = "force-dynamic";

async function registerPurchasedTickets(
  wallet: string,
  goalGranted: number | undefined,
  signature: string,
): Promise<void> {
  if (!goalGranted || goalGranted < 1) return;
  try {
    await registerTicketsOnChain(wallet, goalGranted, signature);
  } catch (e) {
    console.error("registerTicketsOnChain failed (entry)", e);
  }
}

/**
 * POST /api/campaign/enter { txHash }
 *
 * Records a confirmed Solana entry. The transaction must contain native SOL
 * SystemProgram transfers from the signed-in wallet: 0.01 SOL to treasury and
 * 0.09 SOL to the prize vault (0.1 SOL total). There is no organizer seed.
 */
export async function POST(req: Request) {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const wallet = session.wallet;
  let body: { txHash?: unknown };
  try {
    body = (await req.json()) as { txHash?: unknown };
  } catch {
    body = {};
  }
  const txHash = typeof body.txHash === "string" ? body.txHash : "";
  if (!txHash) return NextResponse.json({ error: "txHash required" }, { status: 400 });

  const referral = await getLocalReferralForBuyer(wallet);

  let supabase;
  try {
    supabase = getServiceClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`campaign enter local store: Supabase is not configured (${message})`);

    const v = await verifySolPayment({ signature: txHash, referrer: referral?.referrerWallet });
    if (!v.ok) return NextResponse.json({ error: v.reason }, { status: 400 });
    if (!v.from || v.from !== wallet) {
      return NextResponse.json(
        { error: "Payment sender does not match your wallet" },
        { status: 403 },
      );
    }

    const { alreadyProcessed } = await recordLocalCampaignEntry({
      walletAddress: wallet,
      txHash,
      chainId: CHAIN_ID,
      valueLamports: v.valueLamports ?? ENTRY_LAMPORTS.toString(),
    });
    let referralReward;
    if (referral) {
      referralReward = (await recordLocalReferralReward({
        buyerWallet: wallet,
        referrerWallet: referral.referrerWallet,
        code: referral.code,
        txHash,
        lamports: v.referralLamports,
      })).reward;
    }
    await registerPurchasedTickets(wallet, 1, txHash);
    return NextResponse.json({
      ok: true,
      alreadyProcessed,
      ticketCount: 1,
      source: "local-json",
      referral: referralReward
        ? {
            code: referralReward.code,
            referrerWallet: referralReward.referrerWallet,
            lamports: referralReward.lamports,
            status: referralReward.status,
          }
        : null,
    });
  }

  const { data: existing } = await supabase
    .from("entries")
    .select("id")
    .eq("tx_hash", txHash)
    .maybeSingle();

  if (existing) {
    let grants:
      | { goalGranted: number; pointsGranted: number; purchasedGoal: number }
      | undefined;
    try {
      const g = await grantEntryRewards(wallet, existing.id);
      grants = {
        goalGranted: g.goalGranted,
        pointsGranted: g.pointsGranted,
        purchasedGoal: g.purchasedGoal,
      };
    } catch (e) {
      console.error("grantEntryRewards failed (alreadyProcessed)", e);
    }
    await registerPurchasedTickets(wallet, grants?.goalGranted, txHash);
    return NextResponse.json({ ok: true, alreadyProcessed: true, grants });
  }

  const v = await verifySolPayment({ signature: txHash, referrer: referral?.referrerWallet });
  if (!v.ok) return NextResponse.json({ error: v.reason }, { status: 400 });
  if (!v.from || v.from !== wallet) {
    return NextResponse.json(
      { error: "Payment sender does not match your wallet" },
      { status: 403 },
    );
  }

  const { data: inserted, error } = await supabase
    .from("entries")
    .insert({
      wallet_address: wallet,
      tx_hash: txHash,
      chain_id: CHAIN_ID,
      usd_cents: 0,
      ticket_count: 1,
      eth_value_wei: v.valueLamports ?? ENTRY_LAMPORTS.toString(),
      eth_price_usd: null,
      status: "confirmed",
    })
    .select("id")
    .single();

  if (error) {
    if ((error as { code?: string }).code === "23505") {
      const { data: raced } = await supabase
        .from("entries")
        .select("id")
        .eq("tx_hash", txHash)
        .maybeSingle();
      if (raced) {
        const g = await grantEntryRewards(wallet, raced.id);
        const grants = {
          goalGranted: g.goalGranted,
          pointsGranted: g.pointsGranted,
          purchasedGoal: g.purchasedGoal,
        };
        await registerPurchasedTickets(wallet, grants.goalGranted, txHash);
        return NextResponse.json({ ok: true, alreadyProcessed: true, grants });
      }
    }
    console.error("Failed to record entry", error);
    return NextResponse.json({ error: "Failed to record entry" }, { status: 500 });
  }

  let grants:
    | { goalGranted: number; pointsGranted: number; purchasedGoal: number }
    | undefined;
  try {
    const g = await grantEntryRewards(wallet, inserted.id);
    grants = {
      goalGranted: g.goalGranted,
      pointsGranted: g.pointsGranted,
      purchasedGoal: g.purchasedGoal,
    };
  } catch (e) {
    console.error("grantEntryRewards failed (fresh entry)", e);
  }

  await registerPurchasedTickets(wallet, grants?.goalGranted, txHash);
  let referralReward;
  if (referral) {
    referralReward = (await recordLocalReferralReward({
      buyerWallet: wallet,
      referrerWallet: referral.referrerWallet,
      code: referral.code,
      txHash,
      lamports: v.referralLamports,
    })).reward;
  }
  return NextResponse.json({ ok: true, ticketCount: 1, grants, referral: referralReward ?? null });
}
