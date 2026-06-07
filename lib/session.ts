import { SignJWT, jwtVerify } from "jose";

/**
 * Signed-session helpers (server-only).
 *
 * A session is an HS256 JWT carrying only the acting wallet, signed with
 * SESSION_SECRET (or legacy JWT_SECRET). Stored in an httpOnly cookie by the auth routes. The
 * server NEVER trusts a wallet from a request body — it always derives the
 * acting wallet from a verified session created here.
 */

const SESSION_TTL = "7d";

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error("Missing SESSION_SECRET or JWT_SECRET");
  return new TextEncoder().encode(secret);
}

/** Sign a 7-day session JWT for the given (already-lowercased) wallet. */
export async function createSession(wallet: string): Promise<string> {
  return new SignJWT({ wallet })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_TTL)
    .sign(getSecret());
}

/** Verify a session token. Returns { wallet } on success, null on any failure. */
export async function readSession(
  token: string | undefined,
): Promise<{ wallet: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
    });
    const wallet = payload.wallet;
    if (typeof wallet !== "string" || wallet.length === 0) return null;
    return { wallet };
  } catch {
    return null;
  }
}
