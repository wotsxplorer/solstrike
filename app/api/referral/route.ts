import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";

import { readSession } from "@/lib/session";
import { getLocalReferralSnapshot } from "@/lib/local-referral-store";

export const dynamic = "force-dynamic";

function siteBase(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured;
  const host = headers().get("x-forwarded-host") ?? headers().get("host") ?? "localhost:3002";
  const proto = headers().get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function GET() {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  return NextResponse.json(await getLocalReferralSnapshot(session.wallet, siteBase()));
}
