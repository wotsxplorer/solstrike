"use client";

import type { BetMarket, BetOutcome, MatchLite } from "@/app/lib/economy-client";
import { MARKET_SELECTIONS, selectionOdds, selectionLabel } from "./markets";
import styles from "../degen.module.scss";

interface OddsRowProps {
  match: MatchLite;
  market: BetMarket;
  selected: BetOutcome | null;
  locked: boolean;
  onPick: (market: BetMarket, outcome: BetOutcome) => void;
}

export function OddsRow({ match, market, selected, locked, onPick }: OddsRowProps) {
  const selections = MARKET_SELECTIONS[market];
  const gridClass = selections.length === 2 ? styles.oddsGridTwo : styles.oddsGridThree;

  return (
    <div className={`${styles.oddsGrid} ${gridClass}`}>
      {selections.map((outcome) => {
        const value = selectionOdds(match, market, outcome);
        const hasOdds = value > 0;
        const isSelected = selected === outcome;
        const disabled = locked || !hasOdds;

        return (
          <button
            key={outcome}
            type="button"
            disabled={disabled}
            onClick={() => onPick(market, outcome)}
            aria-pressed={isSelected}
            className={`${styles.oddsButton} ${isSelected ? styles.oddsSelected : ""}`}
          >
            <span className={styles.oddsName}>{selectionLabel(match, market, outcome)}</span>
            <span className={styles.oddsValue}>{hasOdds ? value.toFixed(2) : "—"}</span>
          </button>
        );
      })}
    </div>
  );
}
