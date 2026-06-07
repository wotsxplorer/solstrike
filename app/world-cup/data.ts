import type { Team, PrizeCard } from "./types";

export const KICKOFF_DATE = new Date("2026-06-11T17:00:00Z");

// All 48 qualified nations — source: fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/teams
export const TEAMS: Record<string, Team> = {
  // Group A
  MEX: { code: "MEX", name: "Mexico",                 flagCode: "mx" },
  CZE: { code: "CZE", name: "Czechia",                flagCode: "cz" },
  KOR: { code: "KOR", name: "Korea Republic",         flagCode: "kr" },
  RSA: { code: "RSA", name: "South Africa",           flagCode: "za" },
  // Group B
  CAN: { code: "CAN", name: "Canada",                 flagCode: "ca" },
  BIH: { code: "BIH", name: "Bosnia and Herzegovina", flagCode: "ba" },
  QAT: { code: "QAT", name: "Qatar",                  flagCode: "qa" },
  SUI: { code: "SUI", name: "Switzerland",            flagCode: "ch" },
  // Group C
  BRA: { code: "BRA", name: "Brazil",                 flagCode: "br" },
  MAR: { code: "MAR", name: "Morocco",                flagCode: "ma" },
  HAI: { code: "HAI", name: "Haiti",                  flagCode: "ht" },
  SCO: { code: "SCO", name: "Scotland",               flagCode: "gb-sct" },
  // Group D
  USA: { code: "USA", name: "United States",          flagCode: "us" },
  AUS: { code: "AUS", name: "Australia",              flagCode: "au" },
  PAR: { code: "PAR", name: "Paraguay",               flagCode: "py" },
  TUR: { code: "TUR", name: "Türkiye",                flagCode: "tr" },
  // Group E
  CIV: { code: "CIV", name: "Côte d'Ivoire",         flagCode: "ci" },
  GER: { code: "GER", name: "Germany",                flagCode: "de" },
  ECU: { code: "ECU", name: "Ecuador",                flagCode: "ec" },
  CUW: { code: "CUW", name: "Curaçao",               flagCode: "cw" },
  // Group F
  JPN: { code: "JPN", name: "Japan",                  flagCode: "jp" },
  NED: { code: "NED", name: "Nsolerlands",            flagCode: "nl" },
  SWE: { code: "SWE", name: "Sweden",                 flagCode: "se" },
  TUN: { code: "TUN", name: "Tunisia",                flagCode: "tn" },
  // Group G
  BEL: { code: "BEL", name: "Belgium",                flagCode: "be" },
  EGY: { code: "EGY", name: "Egypt",                  flagCode: "eg" },
  IRN: { code: "IRN", name: "IR Iran",                flagCode: "ir" },
  NZL: { code: "NZL", name: "New Zealand",            flagCode: "nz" },
  // Group H
  CPV: { code: "CPV", name: "Cabo Verde",             flagCode: "cv" },
  KSA: { code: "KSA", name: "Saudi Arabia",           flagCode: "sa" },
  ESP: { code: "ESP", name: "Spain",                  flagCode: "es" },
  URU: { code: "URU", name: "Uruguay",                flagCode: "uy" },
  // Group I
  FRA: { code: "FRA", name: "France",                 flagCode: "fr" },
  IRQ: { code: "IRQ", name: "Iraq",                   flagCode: "iq" },
  NOR: { code: "NOR", name: "Norway",                 flagCode: "no" },
  SEN: { code: "SEN", name: "Senegal",                flagCode: "sn" },
  // Group J
  ALG: { code: "ALG", name: "Algeria",                flagCode: "dz" },
  ARG: { code: "ARG", name: "Argentina",              flagCode: "ar" },
  AUT: { code: "AUT", name: "Austria",                flagCode: "at" },
  JOR: { code: "JOR", name: "Jordan",                 flagCode: "jo" },
  // Group K
  COL: { code: "COL", name: "Colombia",               flagCode: "co" },
  COD: { code: "COD", name: "Congo DR",               flagCode: "cd" },
  POR: { code: "POR", name: "Portugal",               flagCode: "pt" },
  UZB: { code: "UZB", name: "Uzbekistan",             flagCode: "uz" },
  // Group L
  CRO: { code: "CRO", name: "Croatia",                flagCode: "hr" },
  ENG: { code: "ENG", name: "England",                flagCode: "gb-eng" },
  GHA: { code: "GHA", name: "Ghana",                  flagCode: "gh" },
  PAN: { code: "PAN", name: "Panama",                 flagCode: "pa" },
};

export const PRIZES: PrizeCard[] = [
  { place: "1ST PLACE", numeral: "I",   prize: "Prize TBD" },
  { place: "2ND PLACE", numeral: "II",  prize: "Prize TBD" },
  { place: "3RD PLACE", numeral: "III", prize: "Prize TBD" },
];
