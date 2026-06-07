"use client";

import { useState } from "react";
import type { BetMarket, BetOutcome, ProfileBet, MatchLite } from "@/app/lib/economy-client";
import { OddsRow } from "./OddsRow";
import { MARKET_BLOCKS, selectionLabel, marketHasOdds } from "./markets";
import { teamCode } from "./team-assets";
import styles from "../degen.module.scss";

interface MatchRowProps {
  match: MatchLite;
  index: number;
  selection: { market: BetMarket; outcome: BetOutcome } | null;
  bets: ProfileBet[];
  onPick: (match: MatchLite, market: BetMarket, outcome: BetOutcome) => void;
}

function kickoffLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}

function Team({ name, right = false }: { name: string; right?: boolean }) {
  return (
    <div className={`${styles.team} ${right ? styles.teamRight : ""}`}>
      <span className={styles.teamCode}>{teamCode(name)}</span>
      <span className={styles.teamName}>{name}</span>
    </div>
  );
}

function BetBadge({ match, bet }: { match: MatchLite; bet: ProfileBet }) {
  return (
    <div className={styles.betBadge}>
      <span>{selectionLabel(match, bet.market, bet.outcome)}</span>
      <strong>{bet.stake.toLocaleString("en-US")} × {bet.oddsAtBet.toFixed(2)}</strong>
    </div>
  );
}

export function MatchRow({ match, index, selection, bets, onPick }: MatchRowProps) {
  const kickoffMs = new Date(match.kickoffUtc).getTime();
  const locked = Number.isFinite(kickoffMs) && Date.now() >= kickoffMs;
  const completed = match.status === "completed";
  const isActive = selection !== null;
  const blocks = MARKET_BLOCKS.filter((b) => marketHasOdds(match, b.key));
  const primary = blocks.filter((b) => b.key === "winner");
  const secondary = blocks.filter((b) => b.key !== "winner");
  const secondaryBet = secondary.filter((b) => bets.some((x) => x.market === b.key));
  const secondaryRest = secondary.filter((b) => !bets.some((x) => x.market === b.key));
  const [expanded, setExpanded] = useState(false);

  function renderBlock({ key, label }: { key: BetMarket; label: string }) {
    const bet = bets.find((b) => b.market === key) ?? null;
    const sel = selection?.market === key ? selection.outcome : null;
    return (
      <div key={key}>
        <div className={styles.marketLabel}>{label}</div>
        {bet ? (
          <BetBadge match={match} bet={bet} />
        ) : (
          <OddsRow
            match={match}
            market={key}
            selected={sel}
            locked={locked || completed}
            onPick={(m, o) => onPick(match, m, o)}
          />
        )}
      </div>
    );
  }

  return (
    <article
      className={`${styles.matchCard} ${isActive ? styles.matchActive : ""} ${bets.length ? styles.matchBet : ""}`}
      data-index={String(index + 1).padStart(2, "0")}
    >
      <div className={styles.matchMeta}>
        <span>{kickoffLabel(match.kickoffUtc)} UTC · {match.groupRound}</span>
        <span className={locked ? styles.statusLocked : styles.statusOpen}>{completed ? "final" : locked ? "locked" : "open"}</span>
      </div>

      <div className={styles.versus}>
        <Team name={match.homeTeam} />
        <span className={styles.vsPill}>VS</span>
        <Team name={match.awayTeam} right />
      </div>

      <div className={styles.marketStack}>
        {primary.map(renderBlock)}
        {secondaryBet.map(renderBlock)}
        {expanded ? secondaryRest.map(renderBlock) : null}
        {secondaryRest.length > 0 ? (
          <button className={styles.expandButton} type="button" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Fold side markets" : `Open ${secondaryRest.length} side market${secondaryRest.length === 1 ? "" : "s"}`}
          </button>
        ) : null}
      </div>
    </article>
  );
}
