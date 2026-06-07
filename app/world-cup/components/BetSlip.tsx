"use client";

import { useEffect, useMemo, useState } from "react";
import { placeBet, type BetMarket, type BetOutcome, type MatchLite } from "@/app/lib/economy-client";
import { connectAndSignIn, getConnectedWallet } from "@/app/lib/wallet-entry";
import { teamCode } from "./team-assets";
import { selectionOdds, selectionLabel } from "./markets";
import styles from "../degen.module.scss";

const MIN_STAKE = 10;

export interface BetSelection {
  match: MatchLite;
  market: BetMarket;
  outcome: BetOutcome;
}

interface BetSlipProps {
  selection: BetSelection | null;
  points: number;
  connected: boolean;
  onClear: () => void;
  onPlaced: (msg: string) => void;
  onConnected?: (wallet: string) => void;
}

function oddsFor(sel: BetSelection): number {
  return selectionOdds(sel.match, sel.market, sel.outcome);
}

function pickLabel(sel: BetSelection): string {
  return selectionLabel(sel.match, sel.market, sel.outcome);
}

function matchLabel(sel: BetSelection): string {
  return `${teamCode(sel.match.homeTeam)} / ${teamCode(sel.match.awayTeam)}`;
}

export function BetSlip({ selection, points, connected, onClear, onPlaced, onConnected }: BetSlipProps) {
  const [stakeText, setStakeText] = useState("100");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setStakeText("100");
  }, [selection?.match.id, selection?.market, selection?.outcome]);

  const odds = selection ? oddsFor(selection) : 0;
  const stake = useMemo(() => {
    const n = Math.floor(Number(stakeText));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [stakeText]);
  const payout = stake > 0 && odds > 0 ? Math.round(stake * odds) : 0;
  const stakeValid = stake >= MIN_STAKE;
  const affordable = stake <= points;

  async function handlePlace() {
    if (!selection || busy) return;
    setError(null);
    if (!stakeValid) return setError(`Minimum stake is ${MIN_STAKE} GOAL.`);
    if (!affordable) return setError("Not enough GOAL points for that stake.");

    setBusy(true);
    try {
      const wallet = await getConnectedWallet();
      if (!wallet) {
        const res = await connectAndSignIn();
        if ("error" in res) return setError(res.error);
        onConnected?.(res.wallet);
      }
      const result = await placeBet(selection.match.id, selection.market, selection.outcome, stake);
      if (!result.ok) return setError(result.error);
      onPlaced(`Ticket printed · ${stake.toLocaleString("en-US")} GOAL on ${pickLabel(selection)} for ${result.potentialPayout.toLocaleString("en-US")} possible`);
      onClear();
    } finally {
      setBusy(false);
    }
  }

  if (!selection) {
    return (
      <aside className={styles.slip}>
        <div className={styles.slipTop}>
          <div>
            <p className={styles.slipEyebrow}>Degen slip</p>
            <h2 className={styles.slipTitle}>Pick a market</h2>
          </div>
        </div>
        <p className={styles.slipText}>
          Browse the board, smash an odds tile, then size your GOAL stake. Entry is 0.1 SOL; match bets use in-app GOAL points.
        </p>
        <div className={styles.balanceRow}>
          <span>Your GOAL stack</span>
          <strong>{points.toLocaleString("en-US")}</strong>
        </div>
      </aside>
    );
  }

  const ctaLabel = busy ? "Printing ticket…" : connected ? "Lock bet" : "Connect + lock bet";

  return (
    <aside className={`${styles.slip} ${styles.slipDark}`}>
      <div className={styles.slipTop}>
        <div>
          <p className={styles.slipEyebrow}>Degen slip</p>
          <h2 className={styles.slipTitle}>{matchLabel(selection)}</h2>
        </div>
        <button type="button" onClick={onClear} className={styles.clearButton}>clear</button>
      </div>

      <div className={styles.pickBox}>
        <strong>{pickLabel(selection)}</strong>
        <span>{odds.toFixed(2)}</span>
      </div>

      <label className={styles.slipText} htmlFor="stake-input">Stake GOAL points</label>
      <div className={styles.stakeInput}>
        <input
          id="stake-input"
          type="number"
          inputMode="numeric"
          min={MIN_STAKE}
          step={1}
          value={stakeText}
          onChange={(e) => setStakeText(e.target.value)}
          onBlur={() => { if (stake > 0) setStakeText(String(stake)); }}
        />
      </div>
      <div className={styles.quickRow}>
        {[10, 50, 100, 500].map((v) => (
          <button key={v} type="button" className={styles.quickButton} onClick={() => setStakeText(String(v))}>{v}</button>
        ))}
      </div>

      <div className={styles.payoutRow}>
        <span>Possible return</span>
        <strong>{payout.toLocaleString("en-US")}</strong>
      </div>
      <div className={styles.balanceRow}>
        <span>Available</span>
        <strong>{points.toLocaleString("en-US")}</strong>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}
      <button type="button" className={styles.placeButton} disabled={busy || !stakeValid || !affordable} onClick={handlePlace}>
        {ctaLabel}
      </button>
    </aside>
  );
}
