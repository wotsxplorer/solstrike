import { mkdir, readFile, rename, writeFile } from "fs/promises";
import { dirname, join } from "path";

import type { Match } from "@/app/world-cup/match-types";
import { DEMO_GROUP } from "@/lib/demo";

export type LocalOutcome = "home" | "draw" | "away";

interface LocalPrediction {
  walletAddress: string;
  matchId: string;
  market: string;
  pick: { outcome: LocalOutcome };
  createdAt: string;
}

interface LocalWorldCupStore {
  version: 1;
  matches: Match[];
  predictions: LocalPrediction[];
  updatedAt: string;
}

const DEFAULT_PATH = join(process.cwd(), ".sol-striker-data", "world-cup-predictions.json");

function storePath(): string {
  return process.env.SOL_STRIKER_WORLD_CUP_STORE_PATH || DEFAULT_PATH;
}

const defaultMatches: Match[] = [
  {
    id: "wc26-opener-mex-v-rsa",
    homeTeam: { code: "MEX", name: "Mexico", flagCode: "mx", oddsApiName: "Mexico" },
    awayTeam: { code: "RSA", name: "South Africa", flagCode: "za", oddsApiName: "South Africa" },
    kickoffUtc: "2026-06-11T19:00:00.000Z",
    groupRound: "Group A",
    status: "upcoming",
    odds: { home: 1.85, draw: 3.4, away: 4.2 },
    totals: { line: 2.5, over: 1.95, under: 1.85 },
    btts: { yes: 1.9, no: 1.86 },
    doubleChance: { homeDraw: 1.22, homeAway: 1.3, drawAway: 1.92 },
  },
  {
    id: "wc26-usa-v-can",
    homeTeam: { code: "USA", name: "United States", flagCode: "us", oddsApiName: "United States" },
    awayTeam: { code: "CAN", name: "Canada", flagCode: "ca", oddsApiName: "Canada" },
    kickoffUtc: "2026-06-12T01:00:00.000Z",
    groupRound: "Group B",
    status: "upcoming",
    odds: { home: 2.05, draw: 3.2, away: 3.7 },
    totals: { line: 2.5, over: 1.88, under: 1.92 },
    btts: { yes: 1.82, no: 1.96 },
    doubleChance: { homeDraw: 1.28, homeAway: 1.34, drawAway: 1.74 },
  },
  {
    id: "demo-sol-v-striker",
    homeTeam: { code: "SOL", name: "Solana FC", flagCode: "", oddsApiName: "Solana FC" },
    awayTeam: { code: "STR", name: "Striker DAO", flagCode: "", oddsApiName: "Striker DAO" },
    kickoffUtc: "2026-06-10T12:00:00.000Z",
    groupRound: DEMO_GROUP,
    status: "upcoming",
    odds: { home: 1.7, draw: 3.8, away: 4.8 },
    totals: { line: 3.5, over: 2.05, under: 1.75 },
    btts: { yes: 1.62, no: 2.2 },
    doubleChance: { homeDraw: 1.18, homeAway: 1.24, drawAway: 2.05 },
  },
];

function freshStore(): LocalWorldCupStore {
  return {
    version: 1,
    matches: defaultMatches,
    predictions: [],
    updatedAt: new Date().toISOString(),
  };
}

async function readStore(): Promise<LocalWorldCupStore> {
  try {
    const parsed = JSON.parse(await readFile(storePath(), "utf8")) as Partial<LocalWorldCupStore>;
    return {
      version: 1,
      matches: Array.isArray(parsed.matches) && parsed.matches.length > 0 ? parsed.matches : defaultMatches,
      predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return freshStore();
  }
}

async function writeStore(store: LocalWorldCupStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  const file = storePath();
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, `${JSON.stringify(store, null, 2)}\n`);
  await rename(tmp, file);
}

export async function getLocalWorldCupSnapshot(wallet: string | null, demo: boolean) {
  const store = await readStore();
  const matches = store.matches.filter((match) =>
    demo ? match.groupRound === DEMO_GROUP : match.groupRound !== DEMO_GROUP,
  );
  const predictions = wallet
    ? store.predictions
        .filter((prediction) => prediction.walletAddress.toLowerCase() === wallet.toLowerCase())
        .map((prediction) => ({ matchId: prediction.matchId, prediction: prediction.pick.outcome }))
    : [];

  return {
    predictions,
    matches,
    degraded: false,
    source: "local-json" as const,
    updatedAt: store.updatedAt,
  };
}

export async function recordLocalWorldCupPrediction(input: {
  wallet: string;
  matchId: string;
  market: string;
  outcome: LocalOutcome;
}) {
  const store = await readStore();
  const match = store.matches.find((row) => row.id === input.matchId);
  if (!match) return { ok: false as const, status: 404, error: "Match not found" };

  const lockAt = new Date(match.kickoffUtc).getTime() - 5 * 60 * 1000;
  if (Date.now() >= lockAt) return { ok: false as const, status: 400, error: "Predictions closed" };

  const exists = store.predictions.some(
    (prediction) =>
      prediction.walletAddress.toLowerCase() === input.wallet.toLowerCase() &&
      prediction.matchId === input.matchId &&
      prediction.market === input.market,
  );
  if (exists) return { ok: false as const, status: 400, error: "Already submitted" };

  store.predictions.push({
    walletAddress: input.wallet,
    matchId: input.matchId,
    market: input.market,
    pick: { outcome: input.outcome },
    createdAt: new Date().toISOString(),
  });
  await writeStore(store);
  return { ok: true as const };
}
