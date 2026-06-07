import { fetchWorldCupOdds } from "@/lib/odds-api";
import { resolveTeam, isKnownTeam } from "@/lib/team-map";
import { getServiceClient } from "@/lib/supabase";
import { DEMO_SPORT_KEY, DEMO_GROUP } from "@/lib/demo";

export interface SyncResult {
  synced: number;
  unmatched: string[];
}

/**
 * Pull live odds for one sport from the-odds-api, resolve team names to UI
 * codes/flags, and upsert one row per fixture into Supabase `matches`.
 *
 * - id            = 'oa-' + eventId
 * - odds          = { h2h, totals } (averaged across bookmakers upstream)
 * - group_round   = `groupRound` (the WC placeholder, or DEMO_GROUP for /demo)
 * - status        = 'upcoming'
 *
 * @param sportKey   the-odds-api sport key (undefined → the default WC key)
 * @param groupRound the `group_round` label to tag these rows with
 * Returns the row count written + any team names that didn't match the roster.
 */
async function syncFromSport(
  sportKey: string | undefined,
  groupRound: string,
  extraMarkets = false,
): Promise<SyncResult> {
  const games = await fetchWorldCupOdds(sportKey, extraMarkets);

  const nowIso = new Date().toISOString();
  const unmatchedSet = new Set<string>();

  const rows = games.map((game) => {
    const home = resolveTeam(game.homeName);
    const away = resolveTeam(game.awayName);

    if (!isKnownTeam(game.homeName)) unmatchedSet.add(game.homeName);
    if (!isKnownTeam(game.awayName)) unmatchedSet.add(game.awayName);

    return {
      id: `oa-${game.eventId}`,
      odds_api_event_id: game.eventId,
      home_code: home.code,
      home_name: home.name,
      home_flag: home.flagCode,
      away_code: away.code,
      away_name: away.name,
      away_flag: away.flagCode,
      kickoff_utc: game.commenceTime,
      group_round: groupRound,
      status: "upcoming",
      odds: {
        h2h: game.h2h,
        totals: game.totals,
        btts: game.btts,
        doubleChance: game.doubleChance,
      },
      odds_updated_at: nowIso,
    };
  });

  const unmatched = [...unmatchedSet];
  if (unmatched.length > 0) {
    console.warn(
      `[syncMatches] ${unmatched.length} unmatched team name(s):`,
      unmatched.join(", ")
    );
  }

  if (rows.length === 0) {
    return { synced: 0, unmatched };
  }

  const supabase = getServiceClient();
  const { error } = await supabase
    .from("matches")
    .upsert(rows, { onConflict: "id" });

  if (error) {
    throw new Error(`[syncMatches] upsert failed: ${error.message}`);
  }

  return { synced: rows.length, unmatched };
}

/** Sync FIFA World Cup fixtures (the default sport) into `matches`. */
export function syncMatches(): Promise<SyncResult> {
  return syncFromSport(undefined, "Group Stage");
}

/** Sync the Demo-tab league (J League) into `matches`, tagged with DEMO_GROUP.
 *  Pulls the full market set (incl. BTTS + Double Chance) — costs ~2 extra
 *  the-odds-api credits per fixture, acceptable for the ~10 demo matches. */
export function syncDemoMatches(): Promise<SyncResult> {
  return syncFromSport(DEMO_SPORT_KEY, DEMO_GROUP, true);
}
