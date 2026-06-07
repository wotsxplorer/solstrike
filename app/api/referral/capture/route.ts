import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { REFERRAL_COOKIE, normalizeReferralCode } from "@/lib/referral";
import { readSession } from "@/lib/session";
import { captureLocalReferral } from "@/lib/local-referral-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { code?: unknown } = {};
  try {
    body = (await req.json()) as { code?: unknown };
  } catch {
    body = {};
  }
  const code = normalizeReferralCode(typeof body.code === "string" ? body.code : "");
  if (!code) return NextResponse.json({ ok: false, error: "referral code required" }, { status: 400 });

  cookies().set(REFERRAL_COOKIE, code, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  if (!session) return NextResponse.json({ ok: true, code, captured: false, reason: "pending wallet auth" });

  const captured = await captureLocalReferral({ buyerWallet: session.wallet, code });
  if (!captured.ok) {
    if (captured.reason === "self-referral blocked") {
      cookies().delete(REFERRAL_COOKIE);
      return NextResponse.json({ ok: false, error: captured.reason }, { status: 409 });
    }
    return NextResponse.json({ ok: false, error: captured.reason }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    code: captured.attribution.code,
    captured: true,
    alreadyCaptured: captured.alreadyCaptured,
    referrerWallet: captured.attribution.referrerWallet,
  });
}
