/** Solana wallet + 0.1 SOL entry helpers for Sol Striker. */
import { Connection, PublicKey, Transaction, clusterApiUrl } from "@solana/web3.js";
import bs58 from "bs58";
import { buildSolanaSignInMessage } from "@/lib/siwe-message";
import { getQuote } from "@/app/lib/economy-client";
import {
  buyMatchTicketIx,
  fetchTournament,
  fetchWalletStats,
  registerStrikerIx,
} from "@/lib/sol-striker-client";

interface SolanaProvider {
  isPhantom?: boolean;
  publicKey?: { toBase58: () => string };
  connect: () => Promise<{ publicKey: { toBase58: () => string } }>;
  signMessage: (message: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
  signAndSendTransaction: (tx: Transaction) => Promise<{ signature: string }>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

const WALLET_MISSING_MESSAGE = "No Solana wallet detected. Install Phantom or Solflare to continue.";
const WALLET_TIMEOUT_MS = 12_000;

function isUsableProvider(provider: SolanaProvider | undefined): provider is SolanaProvider {
  return Boolean(
    provider &&
      typeof provider.connect === "function" &&
      typeof provider.signMessage === "function" &&
      typeof provider.signAndSendTransaction === "function",
  );
}

function getProvider(): SolanaProvider {
  const provider = typeof window !== "undefined" ? window.solana || window.solflare : undefined;
  if (!isUsableProvider(provider)) {
    throw new Error(WALLET_MISSING_MESSAGE);
  }
  return provider;
}

export function hasSolanaWallet(): boolean {
  if (typeof window === "undefined") return false;
  return isUsableProvider(window.solana) || isUsableProvider(window.solflare);
}

async function withWalletTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${label} timed out. Install or unlock Phantom/Solflare, then try again.`));
    }, WALLET_TIMEOUT_MS);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "include", ...init });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request to ${url} failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

function errMessage(err: unknown): string {
  const code = (err as { code?: number })?.code;
  if (code === 4001) return "Request rejected in wallet.";
  return (err as Error)?.message || "Something went wrong.";
}

function pendingReferralCode(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem("ss_ref") || "";
}

async function capturePendingReferral(): Promise<void> {
  const code = pendingReferralCode();
  if (!code) return;
  await fetch("/api/referral/capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ code }),
  }).catch(() => undefined);
}

export async function getConnectedWallet(): Promise<string | null> {
  try {
    const { wallet } = await getJson<{ wallet: string | null }>("/api/auth/session");
    return wallet || null;
  } catch {
    return null;
  }
}

export async function connectAndSignIn(): Promise<{ wallet: string } | { error: string }> {
  try {
    const provider = getProvider();
    const { publicKey } = await withWalletTimeout(provider.connect(), "Wallet connection");
    const address = publicKey?.toBase58();
    if (!address) throw new Error("No Solana account selected.");

    const { nonce } = await getJson<{ nonce: string }>("/api/auth/nonce");
    const message = new TextEncoder().encode(buildSolanaSignInMessage(address, nonce));
    const signed = await withWalletTimeout(provider.signMessage(message, "utf8"), "Scout Pass signature");
    const signature = bs58.encode(signed.signature);

    const { wallet } = await getJson<{ ok: boolean; wallet: string }>("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, signature }),
    });
    return { wallet };
  } catch (err) {
    return { error: errMessage(err) };
  }
}

export async function buyEntry(): Promise<
  | { txHash: string; grants?: { goalGranted: number; pointsGranted: number; purchasedGoal: number } }
  | { error: string }
> {
  try {
    const provider = getProvider();
    const existing = await getConnectedWallet();
    if (!existing) {
      const res = await connectAndSignIn();
      if ("error" in res) return { error: res.error };
    }

    await capturePendingReferral();

    const connected = await withWalletTimeout(provider.connect(), "Wallet connection");
    const from = new PublicKey(connected.publicKey.toBase58());
    const quote = await getQuote();
    if (!quote) throw new Error("Could not fetch entry quote.");

    const tournamentAddress = quote.tournament;
    if (!tournamentAddress) throw new Error("No active devnet tournament configured.");

    const rpcUrl = quote.rpcUrl || clusterApiUrl("devnet");
    const connection = new Connection(rpcUrl, "confirmed");
    const tournamentPubkey = new PublicKey(tournamentAddress);
    const tournament = await fetchTournament(connection, tournamentPubkey);
    if (!tournament) throw new Error("Active tournament not found on devnet.");
    if (tournament.status !== "Open") throw new Error("Final Whistle has blown — entries are closed.");

    const walletStats = await fetchWalletStats(connection, tournamentPubkey, from);
    if (walletStats && walletStats.tickets >= 100) {
      throw new Error("Max 100 shots on goal per wallet reached.");
    }

    const tx = new Transaction();
    if (!walletStats) {
      tx.add(registerStrikerIx({ striker: from, tournament: tournamentPubkey }));
    }
    tx.add(
      buyMatchTicketIx({
        striker: from,
        tournament: tournamentPubkey,
        totalTickets: tournament.totalTickets,
        clubTreasury: tournament.clubTreasury,
        firstAssist: quote.firstAssist ? new PublicKey(quote.firstAssist) : undefined,
        secondAssist: quote.secondAssist ? new PublicKey(quote.secondAssist) : undefined,
        thirdAssist: quote.thirdAssist ? new PublicKey(quote.thirdAssist) : undefined,
      }),
    );
    tx.feePayer = from;
    tx.recentBlockhash = quote.blockhash;

    const sim = await connection.simulateTransaction(tx);
    if (sim.value.err) {
      throw new Error(`Wallet transaction simulation failed: ${JSON.stringify(sim.value.err)}`);
    }

    const sent = await withWalletTimeout(provider.signAndSendTransaction(tx), "Match Ticket transaction");
    const txHash = sent.signature;

    const eRes = await fetch("/api/campaign/enter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ txHash }),
    });
    const eBody = (await eRes.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      grants?: { goalGranted: number; pointsGranted: number; purchasedGoal: number };
    };
    if (!eRes.ok || !eBody.ok) throw new Error(eBody.error || "Failed to record entry.");
    return { txHash, grants: eBody.grants };
  } catch (err) {
    return { error: errMessage(err) };
  }
}
