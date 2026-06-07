import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { getServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MAX_LEN = 24;

/** Resolve the acting wallet from the verified session cookie (never the body). */
async function sessionWallet(): Promise<string | null> {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  return session?.wallet.toLowerCase() ?? null;
}

/**
 * Normalize an optional string field: trim, enforce max length, and treat an
 * empty string as an explicit clear (null). Returns `undefined` when the field
 * is absent so we only update what the caller actually sent.
 */
function normalizeField(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, MAX_LEN);
}

/**
 * POST /api/profile/update — set the acting wallet's display name and/or tag.
 * Body: { username?, tag? }. Acting wallet comes from the verified session
 * cookie ONLY. A unique-violation on username (23505) surfaces as a clean 400.
 */
export async function POST(req: Request) {
  // 1. Auth: derive the acting wallet from the verified session ONLY.
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // 2. Body: parse and validate shape.
  let body: { username?: unknown; tag?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Reject fields that are present but not strings (and non-empty over the cap).
  if (
    body.username !== undefined &&
    body.username !== null &&
    typeof body.username !== "string"
  ) {
    return NextResponse.json({ error: "Invalid username" }, { status: 400 });
  }
  if (
    body.tag !== undefined &&
    body.tag !== null &&
    typeof body.tag !== "string"
  ) {
    return NextResponse.json({ error: "Invalid tag" }, { status: 400 });
  }

  const username = normalizeField(body.username);
  const tag = normalizeField(body.tag);

  // Nothing to update.
  if (username === undefined && tag === undefined) {
    return NextResponse.json(
      { error: "Nothing to update" },
      { status: 400 },
    );
  }

  const updates: { username?: string | null; tag?: string | null } = {};
  if (username !== undefined) updates.username = username;
  if (tag !== undefined) updates.tag = tag;

  // 3. Persist via the service client (bypasses RLS), keyed on the session wallet.
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("wallet_address", wallet)
    .select("username, tag")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "username taken" }, { status: 400 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    username: (data?.username as string | null) ?? null,
    tag: (data?.tag as string | null) ?? null,
  });
}
