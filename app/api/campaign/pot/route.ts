import { NextResponse } from "next/server";
import { getLocalCampaignSnapshot } from "@/lib/local-campaign-store";
import { getServiceClient } from "@/lib/supabase";

const ENTRIES_CLOSE_AT = process.env.ENTRIES_CLOSE_AT ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const SEED_PRIZE_LAMPORTS = process.env.SEED_PRIZE_LAMPORTS ?? "0";

export const dynamic = "force-dynamic";

async function persistedLocalPot() {
  return NextResponse.json(await getLocalCampaignSnapshot());
}

/** Live prize-pool snapshot: no seed, 90% of confirmed entries. */
export async function GET() {
  let supabase;
  try {
    supabase = getServiceClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`campaign pot local store: Supabase is not configured (${message})`);
    return persistedLocalPot();
  }

  const { data, error } = await supabase
    .from("entries")
    .select("eth_value_wei")
    .eq("status", "confirmed");

  if (error) {
    console.warn("campaign pot local store: failed to load Supabase entries", error);
    return persistedLocalPot();
  }

  const rows = data ?? [];
  let sum = 0n;
  for (const row of rows) {
    const lamports = (row as { eth_value_wei: string | null }).eth_value_wei;
    if (!lamports) continue;
    try {
      // Stored value is the full 0.1 SOL entry lamports; pot is 90%.
      sum += (BigInt(lamports) * 9n) / 10n;
    } catch {
      // Skip malformed rows.
    }
  }

  const potLamports = BigInt(SEED_PRIZE_LAMPORTS) + sum;
  return NextResponse.json({
    potLamports: potLamports.toString(),
    potSol: (Number(potLamports) / 1e9).toFixed(3),
    entries: rows.length,
    seedSol: 0,
    closesAt: ENTRIES_CLOSE_AT,
    degraded: false,
    source: "supabase",
  });
}
