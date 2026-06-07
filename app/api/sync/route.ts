import { NextResponse } from "next/server";
import { syncMatches } from "@/lib/sync-matches";

export const dynamic = "force-dynamic";

/**
 * POST /api/sync → pulls live odds and upserts `matches`.
 *
 * ADMIN-ONLY: requires the 'x-admin-secret' header to equal process.env.ADMIN_SECRET
 * (mirrors /api/admin/settle). The-odds-api FREE plan is 500 req/mo, so this must
 * NOT be publicly callable — an unguarded sync could be spammed to drain the quota.
 */
export async function POST(req: Request) {
  const adminSecret = process.env.ADMIN_SECRET;
  const provided = req.headers.get("x-admin-secret");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await syncMatches();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
