"use client";

import { useMemo, useState } from "react";
import type { Match, PredictionOutcome } from "../match-types";
import { MatchList } from "./MatchList";
import { ConnectedBadge } from "./ConnectedBadge";
import { useWorldCupMatches } from "./use-world-cup-matches";
import { useProfile } from "@/app/hooks";

export function MatchListWrapper() {
  const { user, isLoggedIn, nftList, onAuthFlow } = useProfile();
  const walletAddress: string = (user?.claimWallet || "").toLowerCase();
  const isHolder = (nftList?.length ?? 0) > 0;

  const { matches, predictions, isLoading } = useWorldCupMatches(walletAddress);

  const groups = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const m of matches) {
      if (!seen.has(m.groupRound)) { seen.add(m.groupRound); list.push(m.groupRound); }
    }
    return ["All", ...list.sort()];
  }, [matches]);

  return (
    <section className="px-6 py-16 max-w-7xl mx-auto" id="picks">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent mb-3">Predictions</p>
      <div className="flex items-end justify-between flex-wrap gap-4 mb-4">
        <h2 className="font-condensed font-black text-5xl text-text-primary tracking-wide uppercase">
          PICK YOUR WINNERS
        </h2>
        <a
          href="#how-it-works"
          className="text-xs text-text-muted hover:text-text-secondary uppercase tracking-wider font-bold transition-colors"
        >
          How scoring works ↓
        </a>
      </div>

      {!isLoggedIn && (
        <div className="mb-5 px-4 py-3 rounded-lg border border-border-subtle bg-bg-elevated text-xs text-text-muted font-barlow">
          Picks aren&apos;t saved until you{" "}
          <button onClick={() => onAuthFlow(true)} className="text-text-secondary hover:text-text-primary underline transition-colors">
            connect your wallet
          </button>
          .
        </div>
      )}

      <div className="mb-6">
        <ConnectedBadge onConnectClick={() => onAuthFlow(true)} />
      </div>

      {groups.length > 2 ? (
        <GroupFilter
          groups={groups}
          matches={matches}
          walletAddress={walletAddress}
          predictions={predictions}
          isLoggedIn={isLoggedIn}
          isHolder={isHolder}
          isLoading={isLoading}
          onAuthRequired={() => onAuthFlow(true)}
        />
      ) : (
        <MatchList
          matches={matches}
          walletAddress={walletAddress}
          predictions={predictions}
          isLoggedIn={isLoggedIn}
          isHolder={isHolder}
          onAuthRequired={() => onAuthFlow(true)}
        />
      )}
    </section>
  );
}

function GroupFilter({
  groups, matches, walletAddress, predictions, isLoggedIn, isHolder, isLoading, onAuthRequired,
}: {
  groups: string[];
  matches: Match[];
  walletAddress: string;
  predictions: Record<string, PredictionOutcome>;
  isLoggedIn: boolean;
  isHolder: boolean;
  isLoading: boolean;
  onAuthRequired: () => void;
}) {
  const [activeGroup, setActiveGroup] = useState<string>("All");
  const filtered = activeGroup === "All" ? matches : matches.filter((m) => m.groupRound === activeGroup);
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-6">
        {groups.map((g) => (
          <button
            key={g}
            onClick={() => setActiveGroup(g)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border transition-colors ${
              activeGroup === g
                ? "border-accent bg-accent/10 text-accent"
                : "border-border-subtle text-text-muted hover:border-border-medium hover:text-text-secondary"
            }`}
          >
            {g}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="text-center py-20 text-text-muted font-condensed text-2xl uppercase">Loading matches…</div>
      ) : (
        <MatchList
          matches={filtered}
          walletAddress={walletAddress}
          predictions={predictions}
          isLoggedIn={isLoggedIn}
          isHolder={isHolder}
          onAuthRequired={onAuthRequired}
        />
      )}
    </>
  );
}
