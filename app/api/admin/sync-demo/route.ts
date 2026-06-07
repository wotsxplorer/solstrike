import { NextResponse } from "next/server";
import { syncDemoMatches } from "@/lib/sync-matches";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/sync-demo → pulls live odds for the Demo league (J League)
 * and upserts them into `matches`, tagged with DEMO_GROUP so they only surface
 * in the /demo tab. ADMIN-ONLY (x-admin-secret), mirrors /api/sync — keeps the
 * the-odds-api free quota safe from public spam.
 */
export async function POST(req: Request) {
  const adminSecret = process.env.ADMIN_SECRET;
  const provided = req.headers.get("x-admin-secret");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await syncDemoMatches();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
