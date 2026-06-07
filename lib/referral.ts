export const FIRST_ASSIST_LAMPORTS = 1_000_000n;
export const REFERRAL_COOKIE = "ss_ref";

export interface ReferralLookup {
  code: string;
  walletAddress: string;
}

export type ReferralAttributionResult =
  | { ok: true; code: string; referrerWallet: string }
  | { ok: false; reason: string };

export function normalizeWallet(wallet: string): string {
  return wallet.trim().toLowerCase();
}

export function normalizeReferralCode(input: string | null | undefined): string {
  return (input ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 16);
}

export function codeFromWallet(wallet: string): string {
  const clean = wallet.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return normalizeReferralCode(`SS${clean.slice(0, 4)}${clean.slice(-4)}`);
}

export function makeReferralLink(baseUrl: string, code: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set("ref", normalizeReferralCode(code));
  return url.toString();
}

export function resolveReferralAttribution(input: {
  buyerWallet: string;
  code?: string | null;
  lookup?: ReferralLookup | null;
}): ReferralAttributionResult {
  const code = normalizeReferralCode(input.code);
  if (!code) return { ok: false, reason: "missing referral code" };
  if (!input.lookup || normalizeReferralCode(input.lookup.code) !== code) {
    return { ok: false, reason: "unknown referral code" };
  }

  const buyer = normalizeWallet(input.buyerWallet);
  const referrer = normalizeWallet(input.lookup.walletAddress);
  if (!buyer || !referrer) return { ok: false, reason: "invalid wallet" };
  if (buyer === referrer) return { ok: false, reason: "self-referral blocked" };

  return { ok: true, code, referrerWallet: input.lookup.walletAddress };
}
