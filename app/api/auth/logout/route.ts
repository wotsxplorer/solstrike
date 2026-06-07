import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/logout
 * Clears the session cookie.
 */
export async function POST() {
  cookies().delete("ss_session");
  return NextResponse.json({ ok: true });
}
