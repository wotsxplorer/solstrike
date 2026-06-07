/**
 * Team asset resolution for the point-betting board.
 *
 * The economy MatchLite shape carries FLAT string team NAMES (e.g. "Mexico"),
 * not codes — see app/lib/economy-client.ts. Our jersey assets, however, are
 * named by 3-letter code (public/jerseys/MEX.webp) and flags come from
 * flagcdn.com keyed by ISO alpha-2. This module bridges the two by reusing the
 * canonical TEAMS registry in app/world-cup/data.ts (name + flagCode per code).
 *
 * Pure functions only (no JSX) so they can be imported anywhere.
 */

import { TEAMS } from "../data";

interface TeamAsset {
  code: string;
  flagCode: string;
  name: string;
}

/** name (lowercased, trimmed) -> { code, flagCode, name } built once from TEAMS. */
const BY_NAME: Map<string, TeamAsset> = (() => {
  const map = new Map<string, TeamAsset>();
  for (const t of Object.values(TEAMS)) {
    const asset: TeamAsset = {
      code: t.code,
      flagCode: t.flagCode,
      name: t.name,
    };
    map.set(t.name.toLowerCase().trim(), asset);
    // Also index by code so a code passed as a name still resolves.
    map.set(t.code.toLowerCase().trim(), asset);
  }
  return map;
})();

/** Look up a team by its (display) name; returns null if unknown. */
export function teamAsset(name: string): TeamAsset | null {
  if (!name) return null;
  return BY_NAME.get(name.toLowerCase().trim()) ?? null;
}

/** 3-letter code for a team name, falling back to an uppercased name slug. */
export function teamCode(name: string): string {
  const a = teamAsset(name);
  if (a) return a.code;
  return name.slice(0, 3).toUpperCase();
}

/** Local jersey URL for a team name; falls back to /jerseys/<CODE>.webp. */
export function jerseyUrl(name: string): string {
  return `/jerseys/${teamCode(name)}.webp`;
}

/** flagcdn.com flag URL (24x18) for a team name, or null if unknown. */
export function flagUrl(name: string): string | null {
  const a = teamAsset(name);
  if (!a) return null;
  return `https://flagcdn.com/24x18/${a.flagCode}.png`;
}
