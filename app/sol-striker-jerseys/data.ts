/**
 * Stub for the standalone campaign app.
 * Provides JERSEY_TEAMS (keyed by team code) so match-data.ts can build MatchTeam objects.
 * oddsApiName is set to the team name — sufficient for this standalone build.
 */
import { TEAMS } from "@/app/world-cup/data";

export const JERSEY_TEAMS: Record<
  string,
  { code: string; name: string; flagCode: string; oddsApiName: string }
> = Object.fromEntries(
  Object.entries(TEAMS).map(([key, t]) => [
    key,
    {
      code: t.code,
      name: t.name,
      flagCode: t.flagCode,
      oddsApiName: t.name,
    },
  ])
);
