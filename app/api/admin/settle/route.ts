import { NextResponse } from "next/server";
import { settleMatch } from "@/lib/economy-db";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/settle  { matchId, homeGoals, awayGoals }
 *
 * ADMIN-ONLY manual settle, for testing. M7 will automate this via cron.
 *
 * Auth model (NOT the player session):
 *  - Requires the 'x-admin-secret' header to equal process.env.ADMIN_SECRET.
 *  - If ADMIN_SECRET is unset OR the header is missing/mismatched → 401.
 *
 * Delegates to settleMatch(), which records the score and resolves every
 * pending bet (idempotent — safe to re-run on the same match).
 *
 * NOTE: ADMIN_SECRET must be added to .env.local.
 */
export async function POST(req: Request) {
  // Admin guard — constant string compare against the configured secret.
  const adminSecret = process.env.ADMIN_SECRET;
  const provided = req.headers.get("x-admin-secret");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Parse + validate the body.
  let body: { matchId?: unknown; homeGoals?: unknown; awayGoals?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    body = {};
  }

  const matchId = typeof body.matchId === "string" ? body.matchId.trim() : "";
  if (!matchId) {
    return NextResponse.json({ error: "matchId required" }, { status: 400 });
  }

  const homeGoals = Number(body.homeGoals);
  const awayGoals = Number(body.awayGoals);
  const validGoals = (n: number) => Number.isInteger(n) && n >= 0;
  if (!validGoals(homeGoals) || !validGoals(awayGoals)) {
    return NextResponse.json(
      { error: "homeGoals and awayGoals must be non-negative integers" },
      { status: 400 },
    );
  }

  try {
    const r = await settleMatch(matchId, homeGoals, awayGoals);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
