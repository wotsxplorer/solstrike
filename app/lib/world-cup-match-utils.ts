import type { LeaderboardScope } from '@/app/world-cup/match-types';

/** Predictions close this many ms before kickoff. */
export const LOCK_BEFORE_KICKOFF_MS = 5 * 60 * 1000;

/** Predictions open this many ms before kickoff. */
export const OPEN_BEFORE_KICKOFF_MS = 24 * 60 * 60 * 1000;

/** True once we're within 5 min of kickoff (or past it) — predictions closed. */
export function isMatchLocked(kickoffUtc: string): boolean {
    return Date.now() >= new Date(kickoffUtc).getTime() - LOCK_BEFORE_KICKOFF_MS;
}

/** True once we're within 24h of kickoff (or past it) — prediction window is open. */
export function isPredictionDayOpen(kickoffUtc: string): boolean {
    return Date.now() >= new Date(kickoffUtc).getTime() - OPEN_BEFORE_KICKOFF_MS;
}

/** ISO timestamp at which the prediction window opens (24h before kickoff). */
export function predictionsOpenAt(kickoffUtc: string): string {
    return new Date(new Date(kickoffUtc).getTime() - OPEN_BEFORE_KICKOFF_MS).toISOString();
}

/** UTC start of "today". */
function utcMidnight(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** UTC start of Monday in the same week as `date`. */
function utcMondayStart(date: Date): Date {
    const d = utcMidnight(date);
    const day = d.getUTCDay(); // 0=Sun … 6=Sat
    const diff = (day === 0 ? -6 : 1 - day);
    d.setUTCDate(d.getUTCDate() + diff);
    return d;
}

export function getLeaderboardDateRange(scope: LeaderboardScope): { start: string; end: string } | null {
    if (scope === 'tournament') return null;
    const now = new Date();
    if (scope === 'matchday') {
        const start = utcMidnight(now);
        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 1);
        return { start: start.toISOString(), end: end.toISOString() };
    }
    // weekly: Mon 00:00 UTC → next Mon 00:00 UTC
    const start = utcMondayStart(now);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);
    return { start: start.toISOString(), end: end.toISOString() };
}
