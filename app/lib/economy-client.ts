/**
 * Typed, same-origin client fetchers for the GOAL point / GOAL / SOL economy.
 *
 * Every call is `cache: 'no-store'` and `credentials: 'include'` so the
 * httpOnly `ss_session` cookie rides along and balances are always live.
 *
 * These are framework-agnostic plain async functions — call them from SWR
 * hooks (see app/world-cup/components/use-economy.ts) or directly from
 * button handlers. They never throw on a non-200 unless noted; instead they
 * return `null` / a typed error object so callers can branch cleanly.
 */

export type BetMarket = "winner" | "totals" | "btts" | "double_chance";
export type BetOutcome =
  | "home"
  | "draw"
  | "away"
  | "over"
  | "under"
  | "yes"
  | "no"
  | "home_draw"
  | "home_away"
  | "draw_away";
export type BetStatus = "pending" | "won" | "lost" | "void" | string;

/** A single placed-bet row as returned by /api/profile and /api/bets. */
export interface ProfileBet {
  id: string;
  matchId: string;
  market: BetMarket;
  outcome: BetOutcome;
  stake: number;
  oddsAtBet: number;
  status: BetStatus;
  payout: number;
  createdAt: string;
  homeName?: string;
  awayName?: string;
  kickoffUtc?: string;
}

/** Full economy snapshot for the authenticated wallet (GET /api/profile). */
export interface ProfileSnapshot {
  wallet: string;
  username: string | null;
  tag: string | null;
  pfpUrl: string | null;
  points: number;
  goalTotal: number;
  goalPurchased: number;
  goalConverted: number;
  raffleTickets: number;
  raffleTotalTickets: number;
  raffleOdds: number; // 0..1
  bets: ProfileBet[];
}

/**
 * Trimmed match shape every betting surface relies on. Sourced from
 * GET /api/world-cup/predictions -> .matches (the canonical fixtures list).
 */
export interface MatchLite {
  id: string;
  homeTeam: string;
  awayTeam: string;
  kickoffUtc: string;
  groupRound: string;
  status: string;
  odds?: { home: number; draw: number; away: number };
  totals?: { line: number; over: number; under: number };
  btts?: { yes: number; no: number };
  doubleChance?: { homeDraw: number; homeAway: number; drawAway: number };
  homeGoals?: number;
  awayGoals?: number;
}

/** SOL entry quote (GET /api/campaign/quote). */
export interface CampaignQuote {
  chainId: number;
  cluster: string;
  entrySol: number;
  valueLamports: string;
  treasury: string;
  treasuryBps: number;
  treasuryLamports: string;
  prizeVault: string;
  potBps: number;
  potLamports: string;
  rpcUrl: string;
  tournament: string | null;
  firstAssist?: string | null;
  firstAssistCode?: string | null;
  referralPending?: boolean;
  secondAssist?: string | null;
  thirdAssist?: string | null;
  blockhash: string;
  lastValidBlockHeight: number;
}

/** Live prize pot (GET /api/campaign/pot). */
export interface CampaignPot {
  potLamports: string;
  potSol: string;
  entries: number;
  seedSol: number;
  closesAt: string;
}

export type PlaceBetResult =
  | {
      ok: true;
      betId: string;
      newBalance: number;
      oddsAtBet: number;
      potentialPayout: number;
    }
  | { ok: false; error: string };

export type ConvertTicketsResult =
  | { ok: true; newBalance: number; ticketsAdded: number; pointsBurned: number }
  | { ok: false; error: string };

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/** Shared fetch options: never cache, always send the session cookie. */
function liveInit(init?: RequestInit): RequestInit {
  return { cache: "no-store", credentials: "include", ...init };
}

/** Best-effort JSON parse that never throws. */
async function safeJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/**
 * GET /api/profile -> ProfileSnapshot, or null if unauthenticated (401) or the
 * request otherwise fails. Surfaces should treat `null` as "not signed in".
 */
export async function getProfile(): Promise<ProfileSnapshot | null> {
  const res = await fetch("/api/profile", liveInit());
  if (!res.ok) return null;
  return safeJson<ProfileSnapshot>(res);
}

/** GET /api/bets -> { bets, points }, or null on auth failure / error. */
export async function getBets(): Promise<{
  bets: ProfileBet[];
  points: number;
} | null> {
  const res = await fetch("/api/bets", liveInit());
  if (!res.ok) return null;
  const body = await safeJson<{ bets?: ProfileBet[]; points?: number }>(res);
  if (!body) return null;
  return { bets: body.bets ?? [], points: body.points ?? 0 };
}

/**
 * POST /api/bets — place a point bet at the live odds.
 * `stake` is a whole number of points, minimum 10 (enforced server-side too).
 */
export async function placeBet(
  matchId: string,
  market: BetMarket,
  outcome: BetOutcome,
  stake: number,
): Promise<PlaceBetResult> {
  const res = await fetch(
    "/api/bets",
    liveInit({
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ matchId, market, outcome, stake }),
    }),
  );
  const body = await safeJson<{
    ok?: boolean;
    betId?: string;
    newBalance?: number;
    oddsAtBet?: number;
    potentialPayout?: number;
    error?: string;
  }>(res);

  if (!res.ok || !body || body.ok === false || body.betId == null) {
    return { ok: false, error: body?.error || "Could not place bet." };
  }
  return {
    ok: true,
    betId: body.betId,
    newBalance: body.newBalance ?? 0,
    oddsAtBet: body.oddsAtBet ?? 0,
    potentialPayout: body.potentialPayout ?? 0,
  };
}

/**
 * POST /api/campaign/convert — burn points into GOAL tickets (1000 points = 1).
 * `tickets` is a whole number, minimum 1.
 */
export async function convertTickets(
  tickets: number,
): Promise<ConvertTicketsResult> {
  const res = await fetch(
    "/api/campaign/convert",
    liveInit({
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ tickets }),
    }),
  );
  const body = await safeJson<{
    ok?: boolean;
    newBalance?: number;
    ticketsAdded?: number;
    pointsBurned?: number;
    error?: string;
  }>(res);

  if (!res.ok || !body || body.ok === false) {
    return { ok: false, error: body?.error || "Could not convert tickets." };
  }
  return {
    ok: true,
    newBalance: body.newBalance ?? 0,
    ticketsAdded: body.ticketsAdded ?? tickets,
    pointsBurned: body.pointsBurned ?? 0,
  };
}

/**
 * GET /api/world-cup/predictions -> .matches, mapped to MatchLite.
 * The raw match nests team objects ({ name, ... }); we flatten to plain names.
 */
export async function getMatches(demo = false): Promise<MatchLite[]> {
  const res = await fetch(
    `/api/world-cup/predictions${demo ? "?demo=1" : ""}`,
    liveInit(),
  );
  if (!res.ok) return [];
  const body = await safeJson<{ matches?: RawMatch[] }>(res);
  return (body?.matches ?? []).map(toMatchLite);
}

/** Minimal shape of a raw match row from the predictions endpoint. */
interface RawMatch {
  id: string;
  homeTeam?: { name?: string } | string;
  awayTeam?: { name?: string } | string;
  kickoffUtc: string;
  groupRound: string;
  status: string;
  odds?: { home: number; draw: number; away: number };
  totals?: { line: number; over: number; under: number };
  btts?: { yes: number; no: number };
  doubleChance?: { homeDraw: number; homeAway: number; drawAway: number };
  homeGoals?: number;
  awayGoals?: number;
}

function teamName(t: RawMatch["homeTeam"]): string {
  if (!t) return "";
  return typeof t === "string" ? t : t.name ?? "";
}

function toMatchLite(m: RawMatch): MatchLite {
  return {
    id: m.id,
    homeTeam: teamName(m.homeTeam),
    awayTeam: teamName(m.awayTeam),
    kickoffUtc: m.kickoffUtc,
    groupRound: m.groupRound,
    status: m.status,
    odds: m.odds,
    totals: m.totals,
    btts: m.btts,
    doubleChance: m.doubleChance,
    homeGoals: m.homeGoals,
    awayGoals: m.awayGoals,
  };
}

/** GET /api/campaign/quote -> live $0 seeded SOL entry quote, or null on error. */
export async function getQuote(): Promise<CampaignQuote | null> {
  const res = await fetch("/api/campaign/quote", liveInit());
  if (!res.ok) return null;
  return safeJson<CampaignQuote>(res);
}

/** GET /api/campaign/pot -> live prize pot, or null on error. */
export async function getPot(): Promise<CampaignPot | null> {
  const res = await fetch("/api/campaign/pot", liveInit());
  if (!res.ok) return null;
  return safeJson<CampaignPot>(res);
}

/**
 * POST /api/profile/update — set username and/or tag.
 * NOTE: this route is owned by the profile surface agent; we only call it.
 */
export async function updateProfile(input: {
  username?: string;
  tag?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch(
    "/api/profile/update",
    liveInit({
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(input),
    }),
  );
  const body = await safeJson<{ ok?: boolean; error?: string }>(res);
  if (!res.ok || !body || body.ok === false) {
    return { ok: false, error: body?.error || "Could not update profile." };
  }
  return { ok: true };
}

/**
 * POST /api/profile/avatar — multipart upload of a new avatar image.
 * NOTE: this route is owned by the profile surface agent; we only call it.
 * Returns the new pfpUrl on success.
 */
export async function uploadAvatar(
  file: File,
): Promise<{ ok: true; pfpUrl: string } | { ok: false; error: string }> {
  const form = new FormData();
  form.append("file", file);
  // Do NOT set Content-Type — the browser adds the multipart boundary.
  const res = await fetch(
    "/api/profile/avatar",
    liveInit({ method: "POST", body: form }),
  );
  const body = await safeJson<{
    ok?: boolean;
    pfpUrl?: string;
    error?: string;
  }>(res);
  if (!res.ok || !body || body.ok === false || !body.pfpUrl) {
    return { ok: false, error: body?.error || "Could not upload avatar." };
  }
  return { ok: true, pfpUrl: body.pfpUrl };
}
