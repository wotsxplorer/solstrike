import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { placeBet, getProfileSnapshot } from "@/lib/economy-db";
import {
  isValidSelection,
  type BetMarket,
  type BetOutcome,
} from "@/lib/economy";

export const dynamic = "force-dynamic";

/** Resolve the acting wallet from the verified session cookie (never the body). */
async function sessionWallet(): Promise<string | null> {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  // Lowercase defensively — wallets are keyed lowercased everywhere (sessions are
  // minted lowercased, but normalize here so a future code path can't drift).
  return session?.wallet.toLowerCase() ?? null;
}

/**
 * POST /api/bets — place a fixed-odds point bet.
 * Body: { matchId, outcome, stake }. The acting wallet comes from the session
 * cookie ONLY. All accounting (odds snapshot, stake escrow, kickoff lock) lives
 * in placeBet; this handler is validation + a thin error envelope.
 */
export async function POST(req: Request) {
  // 1. Auth: derive the acting wallet from the verified session ONLY.
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // 2. Body: parse and validate shape. `market` defaults to 'winner' (1X2) so
  //    older clients that omit it keep working.
  let body: {
    matchId?: unknown;
    market?: unknown;
    outcome?: unknown;
    stake?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { matchId, outcome, stake } = body;
  const market = body.market ?? "winner";

  if (typeof matchId !== "string" || matchId.length === 0) {
    return NextResponse.json({ error: "Missing matchId" }, { status: 400 });
  }
  if (
    market !== "winner" &&
    market !== "totals" &&
    market !== "btts" &&
    market !== "double_chance"
  ) {
    return NextResponse.json({ error: "Invalid market" }, { status: 400 });
  }
  if (
    typeof outcome !== "string" ||
    !isValidSelection(market as BetMarket, outcome as BetOutcome)
  ) {
    return NextResponse.json({ error: "Invalid outcome" }, { status: 400 });
  }
  if (typeof stake !== "number" || !Number.isInteger(stake) || stake <= 0) {
    return NextResponse.json(
      { error: "stake must be a positive integer" },
      { status: 400 },
    );
  }

  // 3. Place the bet — surface any economy error as a clean 400.
  try {
    const r = await placeBet(
      wallet,
      matchId,
      market as BetMarket,
      outcome as BetOutcome,
      Number(stake),
    );
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

/**
 * GET /api/bets — the caller's bet book + point balance. Reuses the profile
 * snapshot read model rather than duplicating query logic.
 */
export async function GET() {
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const snap = await getProfileSnapshot(wallet);
  return NextResponse.json({ bets: snap.bets, points: snap.points });
}
