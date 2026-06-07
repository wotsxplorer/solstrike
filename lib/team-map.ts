import { JERSEY_TEAMS } from "@/app/sol-striker-jerseys/data";

export interface ResolvedTeam {
  code: string;
  name: string;
  flagCode: string;
}

/**
 * Map keyed by lowercased oddsApiName → { code, name, flagCode }.
 * Built once from the canonical 48-nation roster.
 */
const BY_ODDS_NAME: Map<string, ResolvedTeam> = (() => {
  const m = new Map<string, ResolvedTeam>();
  for (const t of Object.values(JERSEY_TEAMS)) {
    m.set(t.oddsApiName.toLowerCase(), {
      code: t.code,
      name: t.name,
      flagCode: t.flagCode || "",
    });
  }
  return m;
})();

/**
 * Manual aliases for teams whose the-odds-api name doesn't match the roster's
 * oddsApiName (codes all have jerseys in /public/jerseys; flagCode = ISO alpha-2).
 */
const ALIASES: Record<string, ResolvedTeam> = {
  "south korea": { code: "KOR", name: "South Korea", flagCode: "kr" },
  "czech republic": { code: "CZE", name: "Czechia", flagCode: "cz" },
  "czechia": { code: "CZE", name: "Czechia", flagCode: "cz" },
  "bosnia & herzegovina": { code: "BIH", name: "Bosnia & Herzegovina", flagCode: "ba" },
  "bosnia and herzegovina": { code: "BIH", name: "Bosnia & Herzegovina", flagCode: "ba" },
  "usa": { code: "USA", name: "USA", flagCode: "us" },
  "united states": { code: "USA", name: "USA", flagCode: "us" },
  "turkey": { code: "TUR", name: "Türkiye", flagCode: "tr" },
  "türkiye": { code: "TUR", name: "Türkiye", flagCode: "tr" },
  "turkiye": { code: "TUR", name: "Türkiye", flagCode: "tr" },
  "ivory coast": { code: "CIV", name: "Ivory Coast", flagCode: "ci" },
  "côte d'ivoire": { code: "CIV", name: "Ivory Coast", flagCode: "ci" },
  "cape verde": { code: "CPV", name: "Cape Verde", flagCode: "cv" },
  "iran": { code: "IRN", name: "Iran", flagCode: "ir" },
  "dr congo": { code: "COD", name: "DR Congo", flagCode: "cd" },
  "congo dr": { code: "COD", name: "DR Congo", flagCode: "cd" },
};

/**
 * Resolve a the-odds-api team NAME to UI {code, name, flagCode}.
 * Order: roster oddsApiName → manual alias → fallback (first 3 letters, no flag).
 * Caller is expected to collect the original name for `unmatched` logging.
 */
export function resolveTeam(oddsApiName: string): ResolvedTeam {
  const key = oddsApiName.trim().toLowerCase();
  const hit = BY_ODDS_NAME.get(key) || ALIASES[key];
  if (hit) return hit;

  return {
    code: oddsApiName.trim().slice(0, 3).toUpperCase(),
    name: oddsApiName,
    flagCode: "",
  };
}

/** True if the name maps to a known roster team or alias (used to flag `unmatched`). */
export function isKnownTeam(oddsApiName: string): boolean {
  const key = oddsApiName.trim().toLowerCase();
  return BY_ODDS_NAME.has(key) || key in ALIASES;
}
