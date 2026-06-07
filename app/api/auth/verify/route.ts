import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySiwe } from "@/lib/siwe";
import { createSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/verify  { address, signature }
 * Verifies the SIWE signature against the server-held nonce cookie. On
 * success, mints a 7-day session cookie (ss_session) and clears the nonce.
 * The session is the ONLY thing later routes trust for the acting wallet.
 */
export async function POST(req: Request) {
  let body: { address?: unknown; signature?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { address, signature } = body;
  if (typeof address !== "string" || typeof signature !== "string") {
    return NextResponse.json(
      { error: "Missing address or signature" },
      { status: 400 },
    );
  }

  const jar = cookies();
  const nonce = jar.get("ss_nonce")?.value;
  if (!nonce) {
    return NextResponse.json(
      { error: "Missing or expired nonce" },
      { status: 400 },
    );
  }

  const valid = await verifySiwe(address, nonce, signature);
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const wallet = address.toLowerCase();
  const token = await createSession(wallet);

  jar.set("ss_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  jar.delete("ss_nonce");

  return NextResponse.json({ ok: true, wallet });
}
