import { NextResponse } from "next/server";
import { getRaffleState } from "@/lib/raffle-registry";

export const dynamic = "force-dynamic";

/** GET /api/campaign/raffle — live on-chain raffle state for the /prize page. */
export async function GET() {
  try {
    const state = await getRaffleState();
    return NextResponse.json(state);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
