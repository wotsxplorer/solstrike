import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/session
 * Returns the currently authenticated wallet (or null) by verifying the
 * ss_session cookie. Used by the client to hydrate auth state.
 */
export async function GET() {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  return NextResponse.json({ wallet: session?.wallet ?? null });
}
