"use client";

import { useEffect, useMemo, useState } from "react";
import { mutate as globalMutate } from "swr";
import { getConnectedWallet } from "@/app/lib/wallet-entry";
import { useMatches, useBets, ECONOMY_KEYS } from "./use-economy";
import type { BetMarket, BetOutcome, MatchLite, ProfileBet } from "@/app/lib/economy-client";
import { MatchRow } from "./MatchRow";
import { BetSlip, type BetSelection } from "./BetSlip";
import styles from "../degen.module.scss";

interface SelectionKey {
  matchId: string;
  market: BetMarket;
  outcome: BetOutcome;
}

function groupByDate(matches: MatchLite[]): { date: string; shortDate: string; items: MatchLite[] }[] {
  const now = Date.now();
  const sorted = [...matches].sort((a, b) => {
    const ta = new Date(a.kickoffUtc).getTime();
    const tb = new Date(b.kickoffUtc).getTime();
    const aPast = ta < now;
    const bPast = tb < now;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return ta - tb;
  });

  const buckets: { date: string; shortDate: string; items: MatchLite[] }[] = [];
  const index = new Map<string, number>();
  for (const m of sorted) {
    const d = new Date(m.kickoffUtc);
    const date = Number.isNaN(d.getTime())
      ? "TBD"
      : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    const shortDate = Number.isNaN(d.getTime())
      ? "TBD"
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    if (!index.has(date)) {
      index.set(date, buckets.length);
      buckets.push({ date, shortDate, items: [] });
    }
    buckets[index.get(date)!].items.push(m);
  }
  return buckets;
}

function betsByMatch(bets: ProfileBet[]): Map<string, ProfileBet[]> {
  const map = new Map<string, ProfileBet[]>();
  for (const b of bets) {
    const arr = map.get(b.matchId);
    if (arr) arr.push(b);
    else map.set(b.matchId, [b]);
  }
  return map;
}

export function BettingBoard({ demo = false }: { demo?: boolean } = {}) {
  const { matches, isLoading: matchesLoading } = useMatches(demo);
  const { bets, points, mutate: mutateBets } = useBets();
  const [selKey, setSelKey] = useState<SelectionKey | null>(null);
  const [connected, setConnected] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getConnectedWallet().then((w) => { if (!cancelled) setConnected(Boolean(w)); });
    return () => { cancelled = true; };
  }, []);

  const grouped = useMemo(() => groupByDate(matches), [matches]);
  const betMap = useMemo(() => betsByMatch(bets), [bets]);
  const displayGroups = useMemo(() => selectedDate ? grouped.filter((g) => g.date === selectedDate) : grouped, [grouped, selectedDate]);
  const selection: BetSelection | null = useMemo(() => {
    if (!selKey) return null;
    const match = matches.find((m) => m.id === selKey.matchId);
    return match ? { match, market: selKey.market, outcome: selKey.outcome } : null;
  }, [selKey, matches]);

  function handlePick(match: MatchLite, market: BetMarket, outcome: BetOutcome) {
    setSelKey((prev) => prev && prev.matchId === match.id && prev.market === market && prev.outcome === outcome
      ? null
      : { matchId: match.id, market, outcome });
  }

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  }

  async function handlePlaced(msg: string) {
    showToast(msg);
    await Promise.all([globalMutate(ECONOMY_KEYS.profile), globalMutate(ECONOMY_KEYS.bets), mutateBets()]);
  }

  return (
    <section className={styles.board} id="board">
      <div className={styles.boardHeader}>
        <div>
          <p className={styles.kicker}>Browse matches</p>
          <h2 className={styles.boardTitle}>The sweat board</h2>
          <p className={styles.boardLead}>
            Not a cute bracket page. This is the trading floor: pick match winners, totals, double chance, or both-teams-to-score. Bets lock at kickoff.
          </p>
        </div>
        <div className={styles.econStrip} id="economics" aria-label="economics">
          <div className={styles.econCell}><strong>0.1</strong><span>SOL entry</span></div>
          <div className={styles.econCell}><strong>90%</strong><span>player vault</span></div>
          <div className={styles.econCell}><strong>10%</strong><span>treasury</span></div>
          <div className={styles.econCell}><strong>100</strong><span>max shots / wallet</span></div>
        </div>
      </div>

      {grouped.length > 1 ? (
        <div className={styles.filters}>
          <button type="button" onClick={() => setSelectedDate(null)} className={`${styles.filterButton} ${!selectedDate ? styles.filterActive : ""}`}>All fixtures</button>
          {grouped.map(({ date, shortDate }) => (
            <button key={date} type="button" onClick={() => setSelectedDate(selectedDate === date ? null : date)} className={`${styles.filterButton} ${selectedDate === date ? styles.filterActive : ""}`}>{shortDate}</button>
          ))}
        </div>
      ) : null}

      <div className={styles.boardGrid}>
        <div>
          {matchesLoading ? (
            <div className={styles.loadingState}>Loading match markets…</div>
          ) : displayGroups.length === 0 ? (
            <div className={styles.emptyState}>Fixtures loading soon</div>
          ) : (
            <div className={styles.dayStack}>
              {displayGroups.map(({ date, items }) => (
                <div key={date}>
                  <div className={styles.dayHeader}>
                    <span>{date}</span>
                    <span>{items.length} market sheet{items.length === 1 ? "" : "s"}</span>
                  </div>
                  <div className={styles.matchGrid}>
                    {items.map((match, i) => (
                      <MatchRow
                        key={match.id}
                        index={i}
                        match={match}
                        selection={selKey && selKey.matchId === match.id ? { market: selKey.market, outcome: selKey.outcome } : null}
                        bets={betMap.get(match.id) ?? []}
                        onPick={handlePick}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.rail}>
          <BetSlip selection={selection} points={points} connected={connected} onClear={() => setSelKey(null)} onPlaced={handlePlaced} onConnected={(w) => setConnected(Boolean(w))} />
        </div>
      </div>

      {selection ? (
        <div className={styles.mobileSlip}>
          <BetSlip selection={selection} points={points} connected={connected} onClear={() => setSelKey(null)} onPlaced={handlePlaced} onConnected={(w) => setConnected(Boolean(w))} />
        </div>
      ) : null}

      {toast ? <div className={styles.toast} role="status">{toast}</div> : null}
    </section>
  );
}
