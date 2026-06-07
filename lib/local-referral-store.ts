import { mkdir, readFile, rename, writeFile } from "fs/promises";
import { dirname, join } from "path";
import { randomUUID } from "crypto";

import {
  FIRST_ASSIST_LAMPORTS,
  codeFromWallet,
  normalizeReferralCode,
  normalizeWallet,
  resolveReferralAttribution,
} from "@/lib/referral";

const STORE_PATH = process.env.SOL_STRIKER_REFERRAL_STORE_PATH ?? join(process.cwd(), ".sol-striker-data", "referrals.json");

export interface LocalReferralProfile {
  walletAddress: string;
  code: string;
  createdAt: string;
}

export interface LocalReferralAttribution {
  walletAddress: string;
  referrerWallet: string;
  code: string;
  createdAt: string;
}

export interface LocalReferralReward {
  id: string;
  buyerWallet: string;
  referrerWallet: string;
  code: string;
  txHash: string;
  lamports: string;
  status: "paid";
  createdAt: string;
}

export interface LocalReferralState {
  version: 1;
  profiles: LocalReferralProfile[];
  attributions: LocalReferralAttribution[];
  rewards: LocalReferralReward[];
  updatedAt: string;
}

function emptyState(): LocalReferralState {
  return { version: 1, profiles: [], attributions: [], rewards: [], updatedAt: new Date().toISOString() };
}

async function readState(): Promise<LocalReferralState> {
  try {
    const parsed = JSON.parse(await readFile(STORE_PATH, "utf8")) as Partial<LocalReferralState>;
    return {
      version: 1,
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles.filter(Boolean) as LocalReferralProfile[] : [],
      attributions: Array.isArray(parsed.attributions) ? parsed.attributions.filter(Boolean) as LocalReferralAttribution[] : [],
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards.filter(Boolean) as LocalReferralReward[] : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return emptyState();
    throw error;
  }
}

async function writeState(state: LocalReferralState): Promise<void> {
  await mkdir(dirname(STORE_PATH), { recursive: true });
  state.updatedAt = new Date().toISOString();
  const tmp = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(tmp, STORE_PATH);
}

export async function ensureLocalReferralProfile(walletAddress: string): Promise<LocalReferralProfile> {
  const wallet = normalizeWallet(walletAddress);
  const state = await readState();
  const existing = state.profiles.find((p) => normalizeWallet(p.walletAddress) === wallet);
  if (existing) return existing;

  let code = codeFromWallet(walletAddress);
  let suffix = 1;
  while (state.profiles.some((p) => normalizeReferralCode(p.code) === code)) {
    code = normalizeReferralCode(`${codeFromWallet(walletAddress)}${suffix++}`);
  }
  const profile = { walletAddress, code, createdAt: new Date().toISOString() };
  state.profiles.push(profile);
  await writeState(state);
  return profile;
}

export async function lookupLocalReferralCode(code: string): Promise<LocalReferralProfile | null> {
  const normalized = normalizeReferralCode(code);
  if (!normalized) return null;
  const state = await readState();
  return state.profiles.find((p) => normalizeReferralCode(p.code) === normalized) ?? null;
}

export async function captureLocalReferral(input: { buyerWallet: string; code: string }): Promise<
  | { ok: true; attribution: LocalReferralAttribution; alreadyCaptured: boolean }
  | { ok: false; reason: string }
> {
  const state = await readState();
  const buyer = normalizeWallet(input.buyerWallet);
  const existing = state.attributions.find((a) => normalizeWallet(a.walletAddress) === buyer);
  if (existing) return { ok: true, attribution: existing, alreadyCaptured: true };

  const lookup = state.profiles.find((p) => normalizeReferralCode(p.code) === normalizeReferralCode(input.code));
  const resolved = resolveReferralAttribution({ buyerWallet: input.buyerWallet, code: input.code, lookup });
  if (!resolved.ok) return resolved;

  const attribution = {
    walletAddress: input.buyerWallet,
    referrerWallet: resolved.referrerWallet,
    code: resolved.code,
    createdAt: new Date().toISOString(),
  };
  state.attributions.push(attribution);
  await writeState(state);
  return { ok: true, attribution, alreadyCaptured: false };
}

export async function getLocalReferralForBuyer(walletAddress: string): Promise<LocalReferralAttribution | null> {
  const state = await readState();
  const wallet = normalizeWallet(walletAddress);
  return state.attributions.find((a) => normalizeWallet(a.walletAddress) === wallet) ?? null;
}

export async function recordLocalReferralReward(input: {
  buyerWallet: string;
  referrerWallet: string;
  code: string;
  txHash: string;
  lamports?: string;
}): Promise<{ reward: LocalReferralReward; alreadyProcessed: boolean }> {
  const state = await readState();
  const existing = state.rewards.find((r) => r.txHash === input.txHash);
  if (existing) return { reward: existing, alreadyProcessed: true };

  const reward = {
    id: randomUUID(),
    buyerWallet: input.buyerWallet,
    referrerWallet: input.referrerWallet,
    code: normalizeReferralCode(input.code),
    txHash: input.txHash,
    lamports: input.lamports ?? FIRST_ASSIST_LAMPORTS.toString(),
    status: "paid" as const,
    createdAt: new Date().toISOString(),
  };
  state.rewards.push(reward);
  await writeState(state);
  return { reward, alreadyProcessed: false };
}

export async function getLocalReferralSnapshot(walletAddress: string, baseUrl: string) {
  const profile = await ensureLocalReferralProfile(walletAddress);
  const state = await readState();
  const wallet = normalizeWallet(walletAddress);
  const rewards = state.rewards.filter((r) => normalizeWallet(r.referrerWallet) === wallet);
  const referred = state.attributions.filter((a) => normalizeWallet(a.referrerWallet) === wallet);
  return {
    code: profile.code,
    link: `${baseUrl.replace(/\/$/, "")}/?ref=${profile.code}`,
    worldCupLink: `${baseUrl.replace(/\/$/, "")}/world-cup?ref=${profile.code}`,
    rewardLamports: FIRST_ASSIST_LAMPORTS.toString(),
    referredCount: referred.length,
    paidRewards: rewards.length,
    paidLamports: rewards.reduce((n, r) => n + BigInt(r.lamports), 0n).toString(),
    rewards,
  };
}
