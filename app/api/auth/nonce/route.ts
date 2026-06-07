import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/nonce
 * Issues a short-lived (10 min) httpOnly nonce cookie and returns the nonce
 * so the client can embed it in the SIWE message it asks the wallet to sign.
 */
export async function GET() {
  const nonce = randomBytes(16).toString("hex");

  cookies().set("ss_nonce", nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return NextResponse.json({ nonce });
}
