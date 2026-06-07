import { Connection, PublicKey, clusterApiUrl } from "@solana/web3.js";

/** Solana chain configuration + read-only RPC client. */
function reqEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}`);
  return v;
}

/** Cluster label used for display and entry records. */
export const SOLANA_CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet";

function optionalOrDevnetDefault(name: string, devnetDefault: string): string {
  const configured = process.env[name];
  if (configured) return configured;
  if (SOLANA_CLUSTER === "mainnet-beta") {
    throw new Error(`Missing ${name} for mainnet-beta`);
  }
  return devnetDefault;
}

/** Numeric chain id replacement for the existing DB column. Devnet is recorded as 103. */
export const CHAIN_ID = Number(optionalOrDevnetDefault("NEXT_PUBLIC_SOLANA_CHAIN_ID", "103"));

/** Treasury pubkey that receives 10% ops/flywheel allocation from every entry. */
export const TREASURY = reqEnv("TREASURY_PUBKEY");
export const TREASURY_PUBKEY = new PublicKey(TREASURY);

/** Prize vault pubkey that receives 90% of every entry. No seed from our side. */
export const PRIZE_VAULT = reqEnv("PRIZE_VAULT_PUBKEY");
export const PRIZE_VAULT_PUBKEY = new PublicKey(PRIZE_VAULT);

/** RPC endpoint. Defaults to Solana devnet for safe testing only. */
export const SOLANA_RPC_URL = optionalOrDevnetDefault("SOLANA_RPC_URL", clusterApiUrl("devnet"));

/** Fixed entry: 0.1 SOL. */
export const ENTRY_SOL = Number(process.env.ENTRY_SOL ?? "0.1");
export const ENTRY_LAMPORTS = BigInt(process.env.ENTRY_LAMPORTS ?? "100000000");

/** 10% ops/flywheel treasury, 90% player prize vault. */
export const TREASURY_BPS = Number(process.env.TREASURY_BPS ?? "1000");
export const POT_BPS = 10_000 - TREASURY_BPS;
export const TREASURY_LAMPORTS = (ENTRY_LAMPORTS * BigInt(TREASURY_BPS)) / 10_000n;
export const POT_LAMPORTS = ENTRY_LAMPORTS - TREASURY_LAMPORTS;

/** No organizer seed by design. */
export const SEED_PRIZE_LAMPORTS = "0";
export const SEED_PRIZE_WEI = "0"; // compatibility while older display code is migrated

/** ISO 8601 timestamp after which entries are closed. */
export const ENTRIES_CLOSE_AT = reqEnv("ENTRIES_CLOSE_AT");

export const connection = new Connection(SOLANA_RPC_URL, "confirmed");
