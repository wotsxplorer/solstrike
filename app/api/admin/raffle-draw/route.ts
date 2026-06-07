import { NextResponse } from "next/server";
import { drawWinnerOnChain } from "@/lib/raffle-registry";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/raffle-draw — ADMIN-ONLY trigger for the on-chain VRF draw.
 * Guarded by the x-admin-secret header (== process.env.ADMIN_SECRET), mirroring
 * app/api/admin/settle/route.ts. Returns the draw tx hash; the winner is set
 * when VRF fulfills (read via GET /api/campaign/raffle).
 */
export async function POST(req: Request) {
  const adminSecret = process.env.ADMIN_SECRET;
  const provided = req.headers.get("x-admin-secret");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const txHash = await drawWinnerOnChain();
    return NextResponse.json({ ok: true, txHash });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
