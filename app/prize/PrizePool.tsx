"use client";

import { useState } from "react";
import { mutate } from "swr";
import { buyEntry, hasSolanaWallet } from "@/app/lib/wallet-entry";
import { HeroPot } from "@/app/components/landing/HeroPot";
import { ECONOMY_KEYS } from "@/app/world-cup/components/use-economy";

export function PrizePool() {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function enter() {
    if (busy) return;
    if (!hasSolanaWallet()) {
      setError("Connect wallet first: install Phantom or Solflare to buy a Match Ticket.");
      setStatus("");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("Confirm 0.1 SOL in your wallet…");
    const res = await buyEntry();
    if ("error" in res) {
      setError(res.error);
      setStatus("");
      setBusy(false);
      return;
    }
    await Promise.all([mutate(ECONOMY_KEYS.profile), mutate(ECONOMY_KEYS.bets), mutate("landing:pot")]);
    setStatus(`Entry confirmed: ${res.txHash.slice(0, 8)}…${res.txHash.slice(-8)}`);
    setBusy(false);
  }

  return (
    <section className="min-h-screen bg-[#080807] px-5 py-24 text-[#f0f0eb]">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#EC0000]">Solana entry</p>
          <h1 className="mt-3 font-condensed text-6xl font-black uppercase leading-none">Enter Sol Striker</h1>
          <p className="mt-5 max-w-xl text-lg text-[#b8b8b0]">
            Match Ticket is fixed at 0.1 SOL: 0.09 SOL goes to the player-powered Trophy Vault and 0.01 SOL goes to the Club side / Scout rewards.
          </p>
          <button
            type="button"
            onClick={enter}
            disabled={busy}
            className="mt-8 rounded-md bg-[#EC0000] px-8 py-4 font-bold uppercase tracking-wide text-white disabled:opacity-60"
          >
            {busy ? "Processing…" : "Enter · 0.1 SOL"}
          </button>
          {status ? <p className="mt-4 text-sm font-semibold text-[#8DC63F]">{status}</p> : null}
          {error ? <p className="mt-4 text-sm font-semibold text-[#EC0000]">{error}</p> : null}
        </div>
        <HeroPot />
      </div>
    </section>
  );
}
