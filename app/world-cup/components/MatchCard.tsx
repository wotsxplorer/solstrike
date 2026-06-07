"use client";

import { useState } from "react";
import type { Match, PredictionOutcome } from "../match-types";
import { calculatePoints, getOddsForOutcome } from "@/app/lib/world-cup-points";
import { isMatchLocked } from "@/app/lib/world-cup-match-utils";
import { JerseyPreview } from "./JerseyPreview";

interface MatchCardProps {
  match: Match;
  walletAddress: string;
  userPrediction?: PredictionOutcome | null;
  isLoggedIn: boolean;
  isHolder: boolean;
  onAuthRequired?: () => void;
}

const OUTCOME_LABELS: Record<PredictionOutcome, string> = {
  home: "WIN",
  draw: "DRAW",
  away: "WIN",
};

function getResult(match: Match): PredictionOutcome | null {
  if (match.status !== "completed" || match.homeGoals === undefined || match.awayGoals === undefined)
    return null;
  if (match.homeGoals > match.awayGoals) return "home";
  if (match.homeGoals < match.awayGoals) return "away";
  return "draw";
}

function outcomeButtonCls(active: boolean, winning: boolean, locked: boolean, completed: boolean) {
  if (completed) {
    return winning
      ? "border-accent bg-accent text-white"
      : "border-border-subtle bg-bg-elevated opacity-30";
  }
  if (locked) {
    return active
      ? "border-accent bg-accent text-white"
      : "border-border-subtle bg-bg-elevated opacity-30";
  }
  return active
    ? "border-accent bg-accent text-white cursor-pointer"
    : "border-border-subtle bg-bg-elevated opacity-60 hover:opacity-100 hover:border-border-medium cursor-pointer";
}

export function MatchCard({
  match,
  walletAddress,
  userPrediction: initialPrediction,
  isLoggedIn,
  isHolder,
  onAuthRequired,
}: MatchCardProps) {
  const [prediction, setPrediction] = useState<PredictionOutcome | null>(
    initialPrediction ?? null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locked = isMatchLocked(match.kickoffUtc);
  const completed = match.status === "completed";
  const result = getResult(match);
  const isCorrect = result !== null && prediction === result;
  const pointsEarned =
    isCorrect && match.odds
      ? calculatePoints(getOddsForOutcome(match.odds, prediction!), isHolder)
      : 0;

  async function handleSelect(outcome: PredictionOutcome) {
    if (locked || completed || saving) return;

    // Not connected → prompt wallet connect, do not optimistically set.
    if (!isLoggedIn || !walletAddress) {
      onAuthRequired?.();
      return;
    }

    // Already have a server-persisted pick → immutable, ignore further clicks.
    if (initialPrediction) return;

    setError(null);
    setPrediction(outcome);
    setSaving(true);
    try {
      const res = await fetch("/api/world-cup/predictions", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matchId: match.id,
          market: "winner",
          pick: { outcome },
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setPrediction(null);
        setError(j?.error || "Could not save your pick. Try again.");
      }
    } catch {
      setPrediction(null);
      setError("Network error — your pick wasn't saved.");
    } finally {
      setSaving(false);
    }
  }

  const kickoffDisplay = new Date(match.kickoffUtc).toLocaleString("en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });

  // Resolve jersey image with custom-match override:
  // admin-created matches may carry their own jerseyUrl on the Team.
  const pickedJersey =
    prediction === "draw"
      ? "/jerseys/DRAW.webp"
      : prediction === "home"
        ? (match.homeTeam.jerseyUrl || `/jerseys/${match.homeTeam.code}.webp`)
        : prediction === "away"
          ? (match.awayTeam.jerseyUrl || `/jerseys/${match.awayTeam.code}.webp`)
          : "";

  return (
    <div
      className={`border border-border-subtle rounded-xl overflow-hidden bg-bg-surface transition-colors ${
        completed && isCorrect ? "border-accent/40" : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-bg-elevated border-b border-border-subtle">
        <span className="text-xs uppercase tracking-wider text-text-secondary font-bold">
          {match.groupRound}
        </span>
        <span className="text-xs text-text-secondary">{kickoffDisplay}</span>
      </div>

      {/* Teams */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-4">
        <div className="flex items-center gap-2">
          <img
            src={`https://flagcdn.com/24x18/${match.homeTeam.flagCode}.png`}
            alt={match.homeTeam.name}
            className="w-6 h-[18px] object-cover rounded-sm flex-shrink-0"
          />
          <span className="font-condensed font-black text-lg text-text-primary uppercase leading-none">
            {match.homeTeam.code}
          </span>
        </div>
        <div className="flex flex-col items-center">
          {completed && match.homeGoals !== undefined ? (
            <span className="font-condensed font-black text-2xl text-text-primary">
              {match.homeGoals} – {match.awayGoals}
            </span>
          ) : (
            <span className="font-condensed font-black text-sm text-text-muted uppercase tracking-widest">
              vs
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 justify-end">
          <span className="font-condensed font-black text-lg text-text-primary uppercase leading-none">
            {match.awayTeam.code}
          </span>
          <img
            src={`https://flagcdn.com/24x18/${match.awayTeam.flagCode}.png`}
            alt={match.awayTeam.name}
            className="w-6 h-[18px] object-cover rounded-sm flex-shrink-0"
          />
        </div>
      </div>

      {/* Selector */}
      {!prediction ? (
        <div className="grid grid-cols-3 gap-2 px-4 pb-4">
          {(["home", "draw", "away"] as PredictionOutcome[]).map((outcome) => {
            const odds = match.odds ? getOddsForOutcome(match.odds, outcome) : null;
            const pts = odds ? calculatePoints(odds, isHolder) : null;
            const isWinning = result === outcome;
            const active = prediction === outcome;
            return (
              <button
                key={outcome}
                onClick={() => handleSelect(outcome)}
                disabled={locked || completed}
                className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border transition-all text-center ${outcomeButtonCls(active, isWinning, locked, completed)}`}
              >
                <span className={`text-xs font-bold uppercase tracking-wider ${active || isWinning ? "text-white/80" : "text-text-muted"}`}>
                  {outcome === "home" ? match.homeTeam.code : outcome === "away" ? match.awayTeam.code : "DRAW"}
                </span>
                <span className={`font-condensed font-black text-base ${active || isWinning ? "text-white" : "text-text-primary"}`}>
                  {OUTCOME_LABELS[outcome]}
                </span>
                {odds !== null && (
                  <span className={`text-xs ${active || isWinning ? "text-white/70" : "text-text-muted"}`}>
                    {odds.toFixed(2)} · {pts}pts
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 border-t border-border-subtle">
          {/* Vertical selector */}
          <div className="flex flex-col gap-2 p-4 border-r border-border-subtle">
            {(["home", "draw", "away"] as PredictionOutcome[]).map((outcome) => {
              const odds = match.odds ? getOddsForOutcome(match.odds, outcome) : null;
              const pts = odds ? calculatePoints(odds, isHolder) : null;
              const isSelected = prediction === outcome;
              const isWinning = result === outcome;
              return (
                <button
                  key={outcome}
                  onClick={() => handleSelect(outcome)}
                  disabled={locked || completed}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all ${outcomeButtonCls(isSelected, isWinning, locked, completed)}`}
                >
                  <span className={`text-xs font-bold uppercase tracking-wider w-10 text-left ${isSelected || isWinning ? "text-white/80" : "text-text-muted"}`}>
                    {outcome === "home" ? match.homeTeam.code : outcome === "away" ? match.awayTeam.code : "DRAW"}
                  </span>
                  <span className={`font-condensed font-black text-sm ${isSelected || isWinning ? "text-white" : "text-text-primary"}`}>
                    {OUTCOME_LABELS[outcome]}
                  </span>
                  <span className={`text-xs ${isSelected || isWinning ? "text-white/70" : "text-text-muted"}`}>
                    {odds !== null ? `${odds.toFixed(2)} · ${pts}pts` : "—"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Jersey image */}
          <div className="p-4">
            <div className="rounded-xl overflow-hidden bg-bg-elevated aspect-square">
              <img
                src={pickedJersey}
                alt="Prediction jersey"
                className="w-full h-full object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Lock notice */}
      {locked && !completed && (
        <div className="px-4 pb-3 text-center">
          <span className="text-xs text-text-muted uppercase tracking-wider">
            {prediction
              ? `Locked — ${prediction === "draw" ? "DRAW" : `${prediction === "home" ? match.homeTeam.code : match.awayTeam.code} WIN`}`
              : "Kicked off — no prediction submitted"}
          </span>
        </div>
      )}

      {/* Save error */}
      {error && (
        <div className="px-4 pb-3 text-center">
          <span className="text-xs text-[#f87171] font-barlow">{error}</span>
        </div>
      )}

      {/* Points earned */}
      {completed && (
        <div className={`px-4 pb-3 text-center ${isCorrect ? "text-accent" : "text-text-muted"}`}>
          <span className="font-condensed font-black text-xl">
            {isCorrect ? `+${pointsEarned} pts` : "0 pts"}
          </span>
        </div>
      )}

      {/* Download / share — shown whenever a pick has been made */}
      {prediction && (
        <JerseyPreview
          homeTeamCode={match.homeTeam.code}
          awayTeamCode={match.awayTeam.code}
          homeName={match.homeTeam.name}
          awayName={match.awayTeam.name}
          homeJerseyUrl={match.homeTeam.jerseyUrl}
          awayJerseyUrl={match.awayTeam.jerseyUrl}
          prediction={prediction}
          matchLabel={`${match.homeTeam.name} vs ${match.awayTeam.name}`}
        />
      )}
    </div>
  );
}
