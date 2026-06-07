'use client';

import { useEffect, useState } from 'react';
import type { LeaderboardScope, MatchLeaderRow } from '../match-types';
import { getLeaderboardDateRange } from '@/app/lib/world-cup-match-utils';
import Styles from '../match-prediction.module.scss';

const TABS: { scope: LeaderboardScope; label: string }[] = [
    { scope: 'tournament', label: 'Tournament' },
    { scope: 'weekly', label: 'Weekly' },
    { scope: 'matchday', label: 'Match Day' },
];

function getScopeSubtitle(scope: LeaderboardScope): string | null {
    const range = getLeaderboardDateRange(scope);
    if (!range) return null;
    const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    if (scope === 'matchday') return fmt(range.start);
    return `${fmt(range.start)} – ${fmt(new Date(new Date(range.end).getTime() - 1).toISOString())}`;
}

const RANK_COLORS: Record<number, string> = {
    1: '#D4A843',
    2: '#A1A1A1',
    3: '#B87333',
};

export function MatchLeaderboard({ walletAddress }: { walletAddress?: string }) {
    const [scope, setScope] = useState<LeaderboardScope>('tournament');
    const [entries, setEntries] = useState<MatchLeaderRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const qs = new URLSearchParams({ scope });
        if (walletAddress) qs.set('walletAddress', walletAddress);
        fetch(`/api/world-cup/match-leaderboard?${qs.toString()}`)
            .then(r => r.ok ? r.json() : { entries: [] })
            .then(d => {
                if (cancelled) return;
                setEntries(d.entries ?? []);
                setLoading(false);
            })
            .catch(() => {
                if (cancelled) return;
                setEntries([]);
                setLoading(false);
            });
        return () => { cancelled = true; };
    }, [scope, walletAddress]);

    const sub = getScopeSubtitle(scope);

    return (
        <section className={Styles.leaderSection}>
            <p className={Styles.eyebrow}>Rankings</p>
            <h2 className={Styles.sectionTitle}>LEADERBOARD</h2>
            <p className={Styles.sectionLead}>Updated after every match.</p>

            <div className={Styles.leaderTabs}>
                <div className={Styles.leaderTabsInner}>
                    {TABS.map(({ scope: s, label }) => (
                        <button
                            key={s}
                            type="button"
                            onClick={() => setScope(s)}
                            className={`${Styles.leaderTab} ${scope === s ? Styles.leaderTabActive : ''}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {sub && <span className={Styles.leaderRange}>{sub}</span>}
            </div>

            <div className={Styles.leaderTable}>
                <div className={Styles.leaderHead}>
                    <span>#</span>
                    <span>PLAYER</span>
                    <span>CORRECT</span>
                    <span style={{ textAlign: 'right' }}>PTS</span>
                </div>

                {loading ? (
                    <div className={Styles.leaderEmpty}>Loading…</div>
                ) : entries.length === 0 ? (
                    <div className={Styles.leaderEmpty}>No predictions settled yet — be the first.</div>
                ) : (
                    entries.map(entry => (
                        <div
                            key={entry.walletAddress}
                            className={`${Styles.leaderRow} ${entry.isCurrentUser ? Styles.leaderRowMe : ''}`}
                        >
                            <span className={Styles.leaderRank} style={{ color: RANK_COLORS[entry.rank] ?? '#f0f0eb' }}>{entry.rank}</span>
                            <span className={Styles.leaderName}>
                                {entry.username}
                                {entry.isCurrentUser && <span className={Styles.youTag}>YOU</span>}
                            </span>
                            <span className={Styles.leaderCorrect}>{entry.correctPredictions}/{entry.totalPredictions}</span>
                            <span className={Styles.leaderPts}>{entry.totalPoints}</span>
                        </div>
                    ))
                )}
            </div>
        </section>
    );
}
