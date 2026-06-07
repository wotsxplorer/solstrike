"use client";

import type { Match, PredictionOutcome } from "../match-types";
import { MatchCard } from "./MatchCard";

interface MatchListProps {
  matches: Match[];
  walletAddress: string;
  predictions: Record<string, PredictionOutcome>;
  isLoggedIn: boolean;
  isHolder: boolean;
  onAuthRequired: () => void;
}

export function MatchList({
  matches,
  walletAddress,
  predictions,
  isLoggedIn,
  isHolder,
  onAuthRequired,
}: MatchListProps) {
  const grouped = matches.reduce<Record<string, Match[]>>((acc, match) => {
    const dateKey = new Date(match.kickoffUtc).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(match);
    return acc;
  }, {});

  if (matches.length === 0) {
    return (
      <div className="text-center py-20 text-text-muted">
        <p className="font-condensed text-2xl uppercase">Match schedule loading soon</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {Object.entries(grouped).map(([date, dayMatches]) => (
        <div key={date}>
          <h3 className="font-condensed font-black text-xl text-text-primary uppercase mb-4 border-b border-border-subtle pb-2">
            {date}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {dayMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                walletAddress={walletAddress}
                userPrediction={predictions[match.id] ?? null}
                isLoggedIn={isLoggedIn}
                isHolder={isHolder}
                onAuthRequired={onAuthRequired}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
