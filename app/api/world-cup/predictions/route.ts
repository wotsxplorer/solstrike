import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { Match } from "@/app/world-cup/match-types";
import { getServiceClient } from "@/lib/supabase";
import { readSession } from "@/lib/session";
import { LOCK_BEFORE_KICKOFF_MS } from "@/app/lib/world-cup-match-utils";
import { DEMO_GROUP } from "@/lib/demo";
import { getLocalWorldCupSnapshot, recordLocalWorldCupPrediction } from "@/lib/local-world-cup-store";

export const dynamic = "force-dynamic";

interface MatchRow {
  id: string;
  home_code: string;
  home_name: string;
  home_flag: string | null;
  away_code: string;
  away_name: string;
  away_flag: string | null;
  kickoff_utc: string;
  group_round: string;
  status: string;
  home_goals: number | null;
  away_goals: number | null;
  odds: {
    h2h?: { home: number; draw: number; away: number };
    totals?: { line: number; over: number; under: number };
    btts?: { yes: number; no: number };
    doubleChance?: { homeDraw: number; homeAway: number; drawAway: number };
  } | null;
}

type Outcome = "home" | "draw" | "away";

/** Resolve the acting wallet from the verified session cookie (never the body). */
async function sessionWallet(): Promise<string | null> {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  return session?.wallet ?? null;
}

export async function GET(req: Request) {
  const demo = new URL(req.url).searchParams.get("demo") === "1";
  let supabase;
  try {
    supabase = getServiceClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[predictions] local store: Supabase is not configured (${message})`);
    const wallet = await sessionWallet();
    return NextResponse.json(await getLocalWorldCupSnapshot(wallet, demo));
  }

  // /demo passes ?demo=1 → return ONLY Demo-league fixtures; the World Cup views
  // (default) exclude them so the two never mix in groups/bracket/board.
  const query = supabase.from("matches").select("*").order("kickoff_utc");
  const { data, error } = await (demo
    ? query.eq("group_round", DEMO_GROUP)
    : query.neq("group_round", DEMO_GROUP));

  // Empty / error → UI shows its 'schedule loading' state.
  if (error || !data || data.length === 0) {
    if (error) console.error("[predictions] matches query failed:", error.message);
    return NextResponse.json({ predictions: [], matches: [] });
  }

  const matches: Match[] = (data as MatchRow[]).map((row) => ({
    id: row.id,
    homeTeam: {
      code: row.home_code,
      name: row.home_name,
      flagCode: row.home_flag || "",
      oddsApiName: row.home_name,
    },
    awayTeam: {
      code: row.away_code,
      name: row.away_name,
      flagCode: row.away_flag || "",
      oddsApiName: row.away_name,
    },
    kickoffUtc: row.kickoff_utc,
    groupRound: row.group_round,
    status: row.status as Match["status"],
    odds: row.odds?.h2h ?? undefined,
    totals: row.odds?.totals ?? undefined,
    btts: row.odds?.btts ?? undefined,
    doubleChance: row.odds?.doubleChance ?? undefined,
    homeGoals: row.home_goals ?? undefined,
    awayGoals: row.away_goals ?? undefined,
  }));

  // Only the session wallet's picks are returned — derived from the cookie,
  // never from a query param.
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ predictions: [], matches });
  }

  const { data: predRows, error: predError } = await supabase
    .from("predictions")
    .select("match_id, pick")
    .eq("wallet_address", wallet);

  if (predError) {
    console.error("[predictions] predictions query failed:", predError.message);
    return NextResponse.json({ predictions: [], matches });
  }

  const predictions = (predRows ?? [])
    .map((r) => {
      const pick = r.pick as { outcome?: Outcome } | null;
      return { matchId: r.match_id as string, prediction: pick?.outcome };
    })
    .filter((p): p is { matchId: string; prediction: Outcome } => !!p.prediction);

  return NextResponse.json({ predictions, matches });
}

export async function POST(req: Request) {
  // 1. Auth: derive the acting wallet from the verified session ONLY.
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // 2. Body: parse and validate shape.
  let body: { matchId?: unknown; market?: unknown; pick?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const matchId = body.matchId;
  const market = typeof body.market === "string" ? body.market : "winner";
  const pick = body.pick as { outcome?: unknown } | undefined;
  const outcome = pick?.outcome;

  if (typeof matchId !== "string" || matchId.length === 0) {
    return NextResponse.json({ error: "Missing matchId" }, { status: 400 });
  }
  if (outcome !== "home" && outcome !== "draw" && outcome !== "away") {
    return NextResponse.json({ error: "Invalid pick" }, { status: 400 });
  }

  let supabase;
  try {
    supabase = getServiceClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[predictions] local store POST: Supabase is not configured (${message})`);
    const saved = await recordLocalWorldCupPrediction({
      wallet,
      matchId,
      market,
      outcome: outcome as Outcome,
    });
    if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: saved.status });
    return NextResponse.json({ ok: true, source: "local-json" });
  }

  // 3. Match lookup → 404 if missing.
  const { data: match, error: matchError } = await supabase
    .from("matches")
    .select("id, kickoff_utc, odds")
    .eq("id", matchId)
    .maybeSingle();

  if (matchError) {
    console.error("[predictions] match lookup failed:", matchError.message);
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
  if (!match) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  // 4. Window: open until 5 minutes before kickoff — reject at/after.
  const row = match as Pick<MatchRow, "kickoff_utc" | "odds">;
  const lockAt = new Date(row.kickoff_utc).getTime() - LOCK_BEFORE_KICKOFF_MS;
  if (Date.now() >= lockAt) {
    return NextResponse.json({ error: "Predictions closed" }, { status: 400 });
  }

  // 5. Lock the odds at submission time (winner market → h2h[outcome]).
  let oddsAtLock: number | null = null;
  if (market === "winner") {
    const h2h = row.odds?.h2h;
    if (h2h) oddsAtLock = h2h[outcome as Outcome] ?? null;
  }

  // 6. Insert. Unique(wallet_address, match_id, market) → 400 if already submitted.
  const { error: insertError } = await supabase.from("predictions").insert({
    wallet_address: wallet,
    match_id: matchId,
    market,
    pick: { outcome },
    odds_at_lock: oddsAtLock,
  });

  if (insertError) {
    // 23505 = unique_violation
    if (insertError.code === "23505") {
      return NextResponse.json({ error: "Already submitted" }, { status: 400 });
    }
    console.error("[predictions] insert failed:", insertError.message);
    return NextResponse.json({ error: "Could not save pick" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
