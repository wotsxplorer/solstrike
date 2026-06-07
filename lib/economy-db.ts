/**
 * economy-db.ts — server-only atomic economy helpers (v2 point economy).
 *
 * The single shared surface every economy route calls into. All DB access goes
 * through getServiceClient() (service_role, bypasses RLS) and ALL point mutations
 * flow through the apply_coin_delta RPC — the only sanctioned, race-safe way to
 * move striker_points (it locks the profile row, rejects negative balances, and
 * writes the coin_ledger row in the same transaction).
 *
 * Accounting model (locked — escrow):
 *  - placeBet deducts the stake up front ('bet_stake').
 *  - settle WIN credits round(stake*odds) ('bet_win'); LOSE is a no-op (stake
 *    already forfeited at placement); VOID refunds the stake ('adjust').
 *
 * Wallets are stored lowercased everywhere. Callers MUST derive the acting
 * wallet from the verified session cookie — never from a request body.
 */

import { getServiceClient } from "@/lib/supabase";
import {
  ENTRY_GOAL_GRANT,
  ENTRY_POINTS_GRANT,
  PURCHASED_GOAL_CAP,
  MIN_POINT_BET,
  POINTS_PER_TICKET,
  isValidSelection,
  type BetOutcome,
  type BetMarket,
  type PointsReason,
} from "@/lib/economy";

// ──────────────────────────────────────────────────────────────────────────
// Point mutation primitive
// ──────────────────────────────────────────────────────────────────────────

/**
 * Thin wrapper over the apply_coin_delta RPC — the ONLY sanctioned point
 * mutation. Atomic + race-safe (row lock + ledger write in one transaction).
 * Throws Error(message) on failure (e.g. 'insufficient points', missing
 * profile). Returns the new balance.
 */
async function applyPointsDelta(
  wallet: string,
  delta: number,
  reason: PointsReason,
  ref: string | null,
): Promise<number> {
  const supabase = getServiceClient();
  const { data, error } = await supabase.rpc("apply_coin_delta", {
    p_wallet: wallet,
    p_delta: delta,
    p_reason: reason,
    p_ref: ref,
  });
  if (error) throw new Error(error.message);
  return Number(data);
}

/**
 * Idempotent profile bootstrap. Inserts the profile if absent; never resets
 * striker_points for an existing profile (ignoreDuplicates → no-op on conflict).
 */
export async function ensureProfile(wallet: string): Promise<void> {
  const supabase = getServiceClient();
  const { error } = await supabase
    .from("profiles")
    .upsert(
      { wallet_address: wallet },
      { onConflict: "wallet_address", ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);
}

// ──────────────────────────────────────────────────────────────────────────
// Entry rewards (GOAL ticket + point grant, idempotent per entry)
// ──────────────────────────────────────────────────────────────────────────

export interface EntryGrantResult {
  goalGranted: number;
  pointsGranted: number;
  alreadyGranted: boolean;
  purchasedGoal: number;
}

/**
 * Grant the per-entry rewards (GOAL ticket + points). Delegates to the
 * grant_entry_rewards Postgres function (migration 0004) so the GOAL mint, the
 * point grant, and the idempotency marker all commit in ONE transaction. That
 * closes the double-credit window a multi-statement TS sequence would leave open
 * (crash between the point grant and the marker write → retry re-grants). The
 * PURCHASED_GOAL_CAP applies to purchased tickets only; points are ALWAYS granted.
 */
export async function grantEntryRewards(
  wallet: string,
  entryId: string,
): Promise<EntryGrantResult> {
  const supabase = getServiceClient();
  const { data, error } = await supabase.rpc("grant_entry_rewards", {
    p_wallet: wallet,
    p_entry_id: entryId,
    p_coins: ENTRY_POINTS_GRANT,
    p_goal_per: ENTRY_GOAL_GRANT,
    p_goal_cap: PURCHASED_GOAL_CAP,
  });
  if (error) throw new Error(error.message);

  const r = data as {
    goal_granted: number;
    coins_granted: number;
    already_granted: boolean;
    purchased_goal: number;
  };
  return {
    goalGranted: r.goal_granted,
    pointsGranted: r.coins_granted,
    alreadyGranted: r.already_granted,
    purchasedGoal: r.purchased_goal,
  };
}

// ──────────────────────────────────────────────────────────────────────────
// Betting (escrow: stake deducted at placement)
// ──────────────────────────────────────────────────────────────────────────

export interface PlaceBetResult {
  betId: string;
  newBalance: number;
  oddsAtBet: number;
  potentialPayout: number;
}

/**
 * Place a fixed-odds point bet. Betting locks AT kickoff. Odds are snapshotted
 * from match.odds.h2h[outcome] at placement. The stake is escrowed immediately
 * via apply_coin_delta(-stake) — if that fails (insufficient points) the just-
 * inserted bet row is compensated (deleted) and the error is surfaced.
 */
export async function placeBet(
  wallet: string,
  matchId: string,
  market: BetMarket,
  outcome: BetOutcome,
  stake: number,
): Promise<PlaceBetResult> {
  const supabase = getServiceClient();

  // 1. Validate stake (integer, >= min bet) + selection legal for the market.
  if (!Number.isInteger(stake) || stake < MIN_POINT_BET) {
    throw new Error("min bet is " + MIN_POINT_BET);
  }
  if (!isValidSelection(market, outcome)) {
    throw new Error("invalid selection for market");
  }

  // 2. Profile must exist before any point mutation.
  await ensureProfile(wallet);

  // 3. Match lookup.
  const { data: match, error: matchError } = await supabase
    .from("matches")
    .select("id, kickoff_utc, odds, status")
    .eq("id", matchId)
    .maybeSingle();
  if (matchError) throw new Error(matchError.message);
  if (!match) throw new Error("match not found");

  // 4. Lock betting at kickoff — by time AND by recorded status (defends against
  //    a bad/stale kickoff_utc on an already live/completed match).
  if (match.status === "completed" || match.status === "live") {
    throw new Error("betting closed");
  }
  const kickoffMs = new Date(match.kickoff_utc as string).getTime();
  if (Date.now() >= kickoffMs) {
    throw new Error("betting closed");
  }

  // 5. Snapshot decimal odds + line for the chosen market/outcome.
  //    winner → odds.h2h[home|draw|away]; totals → odds.totals[over|under] (+ line).
  const oddsJson = match.odds as {
    h2h?: Record<string, number>;
    totals?: { line?: number; over?: number; under?: number };
    btts?: { yes?: number; no?: number };
    doubleChance?: { homeDraw?: number; homeAway?: number; drawAway?: number };
  } | null;
  let odds: number | undefined;
  let line: number | null = null;
  if (market === "totals") {
    const t = oddsJson?.totals;
    odds = outcome === "over" ? t?.over : t?.under;
    line = typeof t?.line === "number" ? t.line : null;
  } else if (market === "btts") {
    odds = outcome === "yes" ? oddsJson?.btts?.yes : oddsJson?.btts?.no;
  } else if (market === "double_chance") {
    const dc = oddsJson?.doubleChance;
    odds =
      outcome === "home_draw"
        ? dc?.homeDraw
        : outcome === "home_away"
          ? dc?.homeAway
          : dc?.drawAway;
  } else {
    odds = oddsJson?.h2h?.[outcome];
  }
  if (typeof odds !== "number" || !Number.isFinite(odds)) {
    throw new Error("odds unavailable");
  }

  // 6. Insert the bet (UNIQUE(wallet, match, market) → 23505 if one exists).
  const { data: inserted, error: insertError } = await supabase
    .from("bets")
    .insert({
      wallet_address: wallet,
      match_id: matchId,
      market,
      outcome,
      line,
      stake_coins: stake,
      odds_at_bet: odds,
    })
    .select("id")
    .single();
  if (insertError) {
    if (insertError.code === "23505") {
      throw new Error("you already have a bet on this market");
    }
    throw new Error(insertError.message);
  }
  const betId = inserted.id as string;

  // 7. Escrow the stake. On failure (insufficient): compensate the bet row.
  let newBalance: number;
  try {
    newBalance = await applyPointsDelta(wallet, -stake, "bet_stake", betId);
  } catch {
    await supabase.from("bets").delete().eq("id", betId);
    throw new Error("insufficient points");
  }

  // 8. Potential payout = full stake*odds returned on win.
  const potentialPayout = Math.round(stake * odds);
  return { betId, newBalance, oddsAtBet: odds, potentialPayout };
}

// ──────────────────────────────────────────────────────────────────────────
// Settlement (idempotent — only touches still-pending bets)
// ──────────────────────────────────────────────────────────────────────────

export interface SettleResult {
  matchId: string;
  result: BetOutcome;
  won: number;
  lost: number;
  settled: number;
}

/**
 * Settle a match: record the score/result, then resolve every PENDING bet.
 * Delegates to the settle_match Postgres function (migration 0004) so the payout
 * and the bet status flip commit in ONE transaction. That closes the double-
 * payout window a credit-then-mark TS sequence would leave open (crash after the
 * credit leaves the bet 'pending' → next run pays again). Winners are credited
 * round(stake*odds_at_bet) ('bet_win'); losers are a point no-op. Re-running is
 * idempotent — only still-'pending' bets are touched.
 */
export async function settleMatch(
  matchId: string,
  homeGoals: number,
  awayGoals: number,
): Promise<SettleResult> {
  const supabase = getServiceClient();
  const { data, error } = await supabase.rpc("settle_match", {
    p_match_id: matchId,
    p_home: homeGoals,
    p_away: awayGoals,
  });
  if (error) throw new Error(error.message);

  const r = data as {
    match_id: string;
    result: BetOutcome;
    won: number;
    lost: number;
    settled: number;
  };
  return {
    matchId: r.match_id,
    result: r.result,
    won: r.won,
    lost: r.lost,
    settled: r.settled,
  };
}

// ──────────────────────────────────────────────────────────────────────────
// Points → raffle tickets (one-way burn, uncapped)
// ──────────────────────────────────────────────────────────────────────────

export interface ConvertResult {
  newBalance: number;
  ticketsAdded: number;
  pointsBurned: number;
  convId: string;
}

/**
 * Burn points into raffle tickets (uncapped, one-way). Points are debited first
 * ('ticket_conversion'); if the ticket inserts fail, the burn is refunded
 * ('adjust') and the error rsolrown — points and tickets never drift apart.
 */
export async function convertPointsToTickets(
  wallet: string,
  numTickets: number,
): Promise<ConvertResult> {
  const supabase = getServiceClient();

  // 1. Validate ticket count.
  if (!Number.isInteger(numTickets) || numTickets < 1) {
    throw new Error("convert at least 1 ticket");
  }

  // 2. Profile + conversion id + cost.
  await ensureProfile(wallet);
  const convId = crypto.randomUUID();
  const cost = numTickets * POINTS_PER_TICKET;

  // 3. Burn the points (insufficient → surface a clean error).
  let newBalance: number;
  try {
    newBalance = await applyPointsDelta(wallet, -cost, "ticket_conversion", convId);
  } catch {
    throw new Error("not enough points");
  }

  // 4. Mint the tickets; refund the burn if the insert fails.
  const rows = Array.from({ length: numTickets }, () => ({
    wallet_address: wallet,
    source: "coins" as const, // goal_tickets.source DB value (CHECK: 'purchase'|'coins')
    ref: convId,
  }));
  const { error: ticketError } = await supabase
    .from("goal_tickets")
    .insert(rows);
  if (ticketError) {
    await applyPointsDelta(wallet, cost, "adjust", convId);
    throw new Error(ticketError.message);
  }

  return { newBalance, ticketsAdded: numTickets, pointsBurned: cost, convId };
}

// ──────────────────────────────────────────────────────────────────────────
// Profile snapshot (read model for the profile/dashboard routes)
// ──────────────────────────────────────────────────────────────────────────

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
  raffleOdds: number; // raffleTickets / raffleTotalTickets (0 if none)
  bets: Array<{
    id: string;
    matchId: string;
    market: BetMarket;
    outcome: string;
    stake: number;
    oddsAtBet: number;
    status: string;
    payout: number;
    createdAt: string;
    homeName?: string;
    awayName?: string;
    kickoffUtc?: string;
  }>;
}

/** Count a wallet's GOAL tickets, optionally filtered by source. */
async function countGoal(
  wallet: string | null,
  source?: "purchase" | "coins",
): Promise<number> {
  const supabase = getServiceClient();
  let query = supabase
    .from("goal_tickets")
    .select("id", { count: "exact", head: true });
  if (wallet) query = query.eq("wallet_address", wallet);
  if (source) query = query.eq("source", source);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Build the read-only profile snapshot: balances, raffle position (this
 * wallet's tickets over the global pool), and the wallet's recent bet book
 * joined to match names/kickoff. Pure reads — no mutations.
 */
export async function getProfileSnapshot(
  wallet: string,
): Promise<ProfileSnapshot> {
  const supabase = getServiceClient();

  // Profile bootstrap so a brand-new wallet still returns a clean snapshot.
  await ensureProfile(wallet);

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("username, tag, pfp_url, striker_points")
    .eq("wallet_address", wallet)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);

  // Ticket tallies: this wallet (total/purchased/converted) + global pool.
  const goalPurchased = await countGoal(wallet, "purchase");
  const goalConverted = await countGoal(wallet, "coins");
  const goalTotal = goalPurchased + goalConverted;
  const raffleTotalTickets = await countGoal(null);
  const raffleOdds =
    raffleTotalTickets > 0 ? goalTotal / raffleTotalTickets : 0;

  // Recent bet book joined to match labels (newest first).
  const { data: betRows, error: betsError } = await supabase
    .from("bets")
    .select(
      "id, match_id, market, outcome, stake_coins, odds_at_bet, status, payout_coins, created_at, matches(home_name, away_name, kickoff_utc)",
    )
    .eq("wallet_address", wallet)
    .order("created_at", { ascending: false })
    .limit(50);
  if (betsError) throw new Error(betsError.message);

  const bets = (betRows ?? []).map((row) => {
    // Supabase types the embedded relation as object | array depending on the
    // relationship inference; normalize to a single match record.
    const rawMatch = (row as { matches?: unknown }).matches;
    const match = (Array.isArray(rawMatch) ? rawMatch[0] : rawMatch) as
      | { home_name?: string; away_name?: string; kickoff_utc?: string }
      | undefined;
    return {
      id: row.id as string,
      matchId: row.match_id as string,
      market: (row.market as BetMarket) ?? "winner",
      outcome: row.outcome as string,
      stake: row.stake_coins as number,
      oddsAtBet: Number(row.odds_at_bet),
      status: row.status as string,
      payout: row.payout_coins as number,
      createdAt: row.created_at as string,
      homeName: match?.home_name,
      awayName: match?.away_name,
      kickoffUtc: match?.kickoff_utc,
    };
  });

  return {
    wallet,
    username: (profile?.username as string | null) ?? null,
    tag: (profile?.tag as string | null) ?? null,
    pfpUrl: (profile?.pfp_url as string | null) ?? null,
    points: Number(profile?.striker_points ?? 0),
    goalTotal,
    goalPurchased,
    goalConverted,
    raffleTickets: goalTotal,
    raffleTotalTickets,
    raffleOdds,
    bets,
  };
}
