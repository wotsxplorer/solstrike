"use client";

/**
 * Signed-out state for /profile. Reuses the canonical connectAndSignIn flow
 * (SIWE) from wallet-entry. On success the SWR profile refetches and the page
 * swaps to the real profile view.
 */

import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { connectAndSignIn } from "@/app/lib/wallet-entry";
import { ECONOMY_KEYS } from "@/app/world-cup/components/use-economy";
import { ACCENT } from "./ui";

export function ConnectPrompt() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onConnect() {
    if (busy) return;
    setError("");
    setBusy(true);
    const res = await connectAndSignIn();
    setBusy(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    globalMutate(ECONOMY_KEYS.profile);
    globalMutate(ECONOMY_KEYS.bets);
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <p
        className="text-[11px] font-bold uppercase tracking-[0.25em]"
        style={{ color: ACCENT }}
      >
        Your Profile
      </p>
      <h1 className="mt-3 font-condensed text-5xl font-black uppercase leading-none tracking-tight text-[#f0f0eb] md:text-6xl">
        Connect to play
      </h1>
      <p className="mt-4 max-w-[440px] text-[14px] leading-relaxed text-[#9a9a92]">
        Sign in with your wallet to see your GOAL points, GOAL tickets, raffle
        odds, and your bet history.
      </p>
      <button
        type="button"
        onClick={onConnect}
        disabled={busy}
        className="mt-7 rounded-[5px] px-8 py-3 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        style={{ backgroundColor: ACCENT }}
      >
        {busy ? "Connecting…" : "Connect wallet"}
      </button>
      {error ? (
        <p className="mt-4 text-[13px]" style={{ color: ACCENT }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
