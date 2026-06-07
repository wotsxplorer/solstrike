import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { convertPointsToTickets } from "@/lib/economy-db";
import { registerTicketsOnChain } from "@/lib/raffle-registry";

export const dynamic = "force-dynamic";

/**
 * POST /api/campaign/convert — burn points into raffle tickets.
 *
 * Auth: acting wallet derived from the verified ss_session cookie ONLY
 * (never the body). Body: { tickets } — a positive integer (>= 1).
 */
export async function POST(req: Request) {
  // 1. Auth: derive the acting wallet from the verified session ONLY.
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const wallet = session.wallet.toLowerCase();

  // 2. Body: parse and validate the ticket count.
  let body: { tickets?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const tickets = body.tickets;
  if (!Number.isInteger(tickets) || (tickets as number) < 1) {
    return NextResponse.json(
      { error: "tickets must be a positive integer" },
      { status: 400 },
    );
  }

  // 3. Burn points → mint tickets (atomic; refunds on partial failure).
  try {
    const r = await convertPointsToTickets(wallet, Number(tickets));
    // Best-effort on-chain registration, keyed by the conversion id (idempotent).
    // A failure here must NOT fail the convert — the points are already burned and
    // the tickets minted off-chain; registration can be reconciled later.
    try {
      await registerTicketsOnChain(wallet, r.ticketsAdded, r.convId);
    } catch (e) {
      console.error("registerTicketsOnChain failed (convert)", e);
    }
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
