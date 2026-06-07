import type { BetMarket, BetOutcome, MatchLite } from "@/app/lib/economy-client";
import { teamCode } from "./team-assets";

/** Markets shown per match, in render order. */
export const MARKET_BLOCKS: { key: BetMarket; label: string }[] = [
  { key: "winner", label: "Match Result" },
  { key: "totals", label: "Total Goals" },
  { key: "double_chance", label: "Double Chance" },
  { key: "btts", label: "Both Teams To Score" },
];

/** Selections offered per market (drives the button rows). */
export const MARKET_SELECTIONS: Record<BetMarket, BetOutcome[]> = {
  winner: ["home", "draw", "away"],
  totals: ["over", "under"],
  btts: ["yes", "no"],
  double_chance: ["home_draw", "home_away", "draw_away"],
};

/** Decimal odds for a (market, selection) on a match — 0 if unavailable. */
export function selectionOdds(
  match: MatchLite,
  market: BetMarket,
  outcome: BetOutcome,
): number {
  if (market === "totals") {
    const t = match.totals;
    if (!t) return 0;
    return outcome === "over" ? t.over : outcome === "under" ? t.under : 0;
  }
  if (market === "btts") {
    const b = match.btts;
    if (!b) return 0;
    return outcome === "yes" ? b.yes : outcome === "no" ? b.no : 0;
  }
  if (market === "double_chance") {
    const d = match.doubleChance;
    if (!d) return 0;
    return outcome === "home_draw"
      ? d.homeDraw
      : outcome === "home_away"
        ? d.homeAway
        : outcome === "draw_away"
          ? d.drawAway
          : 0;
  }
  const o = match.odds;
  if (!o) return 0;
  return outcome === "home"
    ? o.home
    : outcome === "draw"
      ? o.draw
      : outcome === "away"
        ? o.away
        : 0;
}

/** The goal line for a match's totals market (defaults to 2.5). */
export function totalsLine(match: MatchLite): number {
  return match.totals?.line ?? 2.5;
}

/** Human label for a (market, selection), e.g. "MEX WIN", "OVER 2.5", "MEX/DRAW". */
export function selectionLabel(
  match: MatchLite,
  market: BetMarket,
  outcome: BetOutcome,
): string {
  const home = teamCode(match.homeTeam);
  const away = teamCode(match.awayTeam);

  if (market === "totals") {
    const line = totalsLine(match);
    if (outcome === "over") return `OVER ${line}`;
    if (outcome === "under") return `UNDER ${line}`;
  }
  if (market === "btts") {
    if (outcome === "yes") return "YES";
    if (outcome === "no") return "NO";
  }
  if (market === "double_chance") {
    if (outcome === "home_draw") return `${home}/DRAW`;
    if (outcome === "home_away") return `${home}/${away}`;
    if (outcome === "draw_away") return `DRAW/${away}`;
  }
  if (outcome === "draw") return "DRAW";
  if (outcome === "home") return `${home} WIN`;
  if (outcome === "away") return `${away} WIN`;
  return String(outcome).toUpperCase();
}

/** Whsoler a market has usable odds to show buttons for. */
export function marketHasOdds(match: MatchLite, market: BetMarket): boolean {
  return MARKET_SELECTIONS[market].some(
    (o) => selectionOdds(match, market, o) > 0,
  );
}
