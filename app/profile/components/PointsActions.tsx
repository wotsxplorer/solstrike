"use client";

/**
 * Buy more player-powered SOL Match Tickets (native-SOL flow), each granting +1 GOAL + 100 points.
 * Refreshes the global SWR profile (ECONOMY_KEYS.profile) on success so the
 * header pills and stats update everywhere.
 *
 * NOTE: the points -> GOAL conversion action was removed from the UI for now
 * (not needed yet). The backend (/api/campaign/convert + convertPointsToTickets)
 * is left intact so it can be re-enabled later.
 */

import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { buyEntry, hasSolanaWallet } from "@/app/lib/wallet-entry";
import { ECONOMY_KEYS } from "@/app/world-cup/components/use-economy";
import { ACCENT, Card, Eyebrow } from "./ui";

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

export function PointsActions({
  onMutated,
  onToast,
}: {
  onMutated: () => void;
  onToast: (msg: string) => void;
}) {
  const [buying, setBuying] = useState(false);
  const [buyStatus, setBuyStatus] = useState("");
  const [buyError, setBuyError] = useState("");

  async function onBuy() {
    if (buying) return;
    setBuyError("");
    if (!hasSolanaWallet()) {
      setBuyError("Connect wallet first: install Phantom or Solflare to buy a Match Ticket.");
      return;
    }
    setBuyStatus("Confirm the 0.1 SOL entry in your wallet…");
    setBuying(true);
    const res = await buyEntry();
    setBuying(false);
    setBuyStatus("");
    if ("error" in res) {
      setBuyError(res.error);
      return;
    }
    const g = res.grants;
    onToast(
      g
        ? `Entry confirmed! +${fmt(g.goalGranted)} GOAL · +${fmt(g.pointsGranted)} points`
        : "Entry confirmed!",
    );
    globalMutate(ECONOMY_KEYS.profile);
    globalMutate(ECONOMY_KEYS.bets);
    onMutated();
  }

  return (
    <Card className="flex flex-col gap-3 p-5">
      <Eyebrow>More Entries</Eyebrow>
      <p className="max-w-[640px] text-[13px] leading-relaxed text-[#9a9a92]">
        Each <span className="text-[#f0f0eb]">0.1 SOL</span> entry grows the
        prize pot and grants you{" "}
        <span className="text-[#f0f0eb]">+1 GOAL ticket</span> and{" "}
        <span className="text-[#f0f0eb]">+100 GOAL points</span>.
      </p>

      <button
        type="button"
        onClick={onBuy}
        disabled={buying}
        className="self-start rounded-md px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        style={{ backgroundColor: ACCENT }}
      >
        {buying ? "Processing…" : "Buy entry · 0.1 SOL"}
      </button>

      <div className="min-h-[18px]" aria-live="polite">
        {buyStatus ? (
          <p className="text-[12px] text-[#9a9a92]">{buyStatus}</p>
        ) : null}
        {buyError ? (
          <p className="text-[12px]" style={{ color: ACCENT }}>
            {buyError}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
