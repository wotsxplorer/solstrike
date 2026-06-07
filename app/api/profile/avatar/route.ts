import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { getServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const BUCKET = "avatars";

/** Resolve the acting wallet from the verified session cookie (never the body). */
async function sessionWallet(): Promise<string | null> {
  const token = cookies().get("ss_session")?.value;
  const session = await readSession(token);
  return session?.wallet.toLowerCase() ?? null;
}

/** Pick a sane file extension from the MIME type (defaults to png). */
function extFromContentType(contentType: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  };
  return map[contentType.toLowerCase()] ?? "png";
}

/**
 * POST /api/profile/avatar — multipart upload of a new avatar image.
 *
 * Auth: acting wallet from the verified session cookie ONLY. Accepts a single
 * `file` form field (image/*, <= 2MB), uploads it to the `avatars` storage
 * bucket at `${wallet}/avatar.<ext>` (upsert), then records the public URL on
 * the profile row. Returns the new public pfpUrl.
 */
export async function POST(req: Request) {
  // 1. Auth.
  const wallet = await sessionWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // 2. Parse multipart form data.
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data" },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  // 3. Validate type + size.
  const contentType = file.type || "";
  if (!contentType.startsWith("image/")) {
    return NextResponse.json(
      { error: "File must be an image" },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be 2MB or smaller" },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = extFromContentType(contentType);
  const path = `${wallet}/avatar.${ext}`;

  const supabase = getServiceClient();

  // 4. Upload (upsert so re-uploads overwrite the same path).
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { upsert: true, contentType });
  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 400 });
  }

  // 5. Resolve the public URL, cache-busted so the browser sees the new image.
  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET).getPublicUrl(path);
  const pfpUrl = `${publicUrl}?v=${Date.now()}`;

  // 6. Record it on the profile row.
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ pfp_url: pfpUrl })
    .eq("wallet_address", wallet);
  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, pfpUrl });
}
