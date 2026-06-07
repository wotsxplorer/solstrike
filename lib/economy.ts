/**
 * Economy configuration — the LOCKED dials from docs/CAMPAIGN-DESIGN.md
 * ("Mechanics (locked)" + "Tunable dials") plus shared point/bet types.
 *
 * Each dial reads from env once at module load with a spec-default fallback,
 * mirroring lib/chain.ts. GOAL points + GOAL tickets are gameplay only (no cash
 * value); real money flows through SOL entries (see lib/chain.ts).
 */

/** $2 entry → +1 GOAL ticket granted per confirmed entry. */
export const ENTRY_GOAL_GRANT = Number(process.env.ENTRY_GOAL_GRANT ?? 1);

/** $2 entry → +100 GOAL points granted per confirmed entry. */
export const ENTRY_POINTS_GRANT = Number(process.env.ENTRY_POINTS_GRANT ?? 100);

/** Purchased-GOAL cap: max 20 *purchased* tickets per account (converted tickets are uncapped). */
export const PURCHASED_GOAL_CAP = Number(process.env.PURCHASED_GOAL_CAP ?? 20);

/** Minimum point bet: stake must be >= 10 points (enforced in app, not DB). */
export const MIN_POINT_BET = Number(process.env.MIN_POINT_BET ?? 10);

/** Points → ticket conversion: 1,000 points = 1 GOAL ticket, uncapped (one-way burn). */
export const POINTS_PER_TICKET = Number(process.env.POINTS_PER_TICKET ?? 1000);

/**
 * A betting market:
 *  - 'winner'        Win-Draw-Win (1X2)
 *  - 'totals'        Over/Under goals
 *  - 'btts'          Both Teams To Score (Yes/No)
 *  - 'double_chance' 1X / 12 / X2
 */
export type BetMarket = "winner" | "totals" | "btts" | "double_chance";

/** A selection within a market (the bets.outcome column value). */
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

/** Valid selections per market — the single source of truth for validation. */
export const MARKET_SELECTIONS: Record<BetMarket, readonly BetOutcome[]> = {
  winner: ["home", "draw", "away"],
  totals: ["over", "under"],
  btts: ["yes", "no"],
  double_chance: ["home_draw", "home_away", "draw_away"],
};

/** True if `outcome` is a legal selection for `market`. */
export function isValidSelection(market: BetMarket, outcome: BetOutcome): boolean {
  return MARKET_SELECTIONS[market]?.includes(outcome) ?? false;
}

/** Bet lifecycle: pending until settle, then won/lost; void on cancellation/no-result. */
export type BetStatus = "pending" | "won" | "lost" | "void";

/** coin_ledger.reason — every point mutation is one of these (see apply_coin_delta). */
export type PointsReason =
  | "entry_grant"
  | "bet_stake"
  | "bet_win"
  | "ticket_conversion"
  | "adjust";
