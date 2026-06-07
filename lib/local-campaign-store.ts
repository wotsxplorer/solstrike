import { mkdir, readFile, rename, writeFile } from "fs/promises";
import { dirname, join } from "path";
import { randomUUID } from "crypto";

import { ENTRY_LAMPORTS, ENTRIES_CLOSE_AT, POT_LAMPORTS } from "@/lib/chain";

const STORE_PATH = process.env.SOL_STRIKER_LOCAL_STORE_PATH ?? join(process.cwd(), ".sol-striker-data", "campaign-state.json");

export interface LocalCampaignEntry {
  id: string;
  walletAddress: string;
  txHash: string;
  chainId: number;
  valueLamports: string;
  status: "confirmed";
  createdAt: string;
}

export interface LocalCampaignState {
  version: 1;
  closesAt: string;
  entries: LocalCampaignEntry[];
  updatedAt: string;
}

export interface LocalCampaignSnapshot {
  potLamports: string;
  potSol: string;
  entries: number;
  seedSol: number;
  closesAt: string;
  degraded: false;
  source: "local-json";
  updatedAt: string;
}

function emptyState(): LocalCampaignState {
  const now = new Date().toISOString();
  return { version: 1, closesAt: ENTRIES_CLOSE_AT, entries: [], updatedAt: now };
}

async function ensureStoreDir() {
  await mkdir(dirname(STORE_PATH), { recursive: true });
}

async function readState(): Promise<LocalCampaignState> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalCampaignState>;
    return {
      version: 1,
      closesAt: typeof parsed.closesAt === "string" ? parsed.closesAt : ENTRIES_CLOSE_AT,
      entries: Array.isArray(parsed.entries) ? parsed.entries.filter(Boolean) as LocalCampaignEntry[] : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ENOENT") return emptyState();
    throw error;
  }
}

async function writeState(state: LocalCampaignState): Promise<void> {
  await ensureStoreDir();
  state.updatedAt = new Date().toISOString();
  state.closesAt = ENTRIES_CLOSE_AT;
  const tmp = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(tmp, STORE_PATH);
}

export async function recordLocalCampaignEntry(input: {
  walletAddress: string;
  txHash: string;
  chainId: number;
  valueLamports?: string | null;
}): Promise<{ entry: LocalCampaignEntry; alreadyProcessed: boolean }> {
  const state = await readState();
  const existing = state.entries.find((entry) => entry.txHash === input.txHash);
  if (existing) return { entry: existing, alreadyProcessed: true };

  const entry: LocalCampaignEntry = {
    id: randomUUID(),
    walletAddress: input.walletAddress,
    txHash: input.txHash,
    chainId: input.chainId,
    valueLamports: input.valueLamports ?? ENTRY_LAMPORTS.toString(),
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };
  state.entries.push(entry);
  await writeState(state);
  return { entry, alreadyProcessed: false };
}

export async function getLocalCampaignSnapshot(): Promise<LocalCampaignSnapshot> {
  const state = await readState();
  let potLamports = 0n;
  for (const entry of state.entries) {
    if (entry.status !== "confirmed") continue;
    try {
      potLamports += (BigInt(entry.valueLamports) * POT_LAMPORTS) / ENTRY_LAMPORTS;
    } catch {
      // Skip malformed persisted rows rather than taking the API down.
    }
  }

  return {
    potLamports: potLamports.toString(),
    potSol: (Number(potLamports) / 1e9).toFixed(3),
    entries: state.entries.filter((entry) => entry.status === "confirmed").length,
    seedSol: 0,
    closesAt: ENTRIES_CLOSE_AT,
    degraded: false,
    source: "local-json",
    updatedAt: state.updatedAt,
  };
}
