import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { getProfileSnapshot } from "@/lib/economy-db";

export const dynamic = "force-dynamic";

/**
 * GET /api/profile — the acting wallet's read-only profile snapshot
 * (balances, raffle position, recent bet book).
 *
 * Auth: acting wallet derived from the verified ss_session cookie ONLY.
 */
export async function GET() {
  // Auth: derive the acting wallet from the verified session ONLY.
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  return NextResponse.json(
    await getProfileSnapshot(session.wallet.toLowerCase()),
  );
}
