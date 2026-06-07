import type { MatchOdds, PredictionOutcome } from '@/app/world-cup/match-types';

export const HOLDER_MULTIPLIER = 1.5;

/** Points for a correct prediction = round(odds × 100), with optional holder 1.5×. */
export function calculatePoints(odds: number, isHolder: boolean): number {
    const base = Math.round(odds * 100);
    return Math.round(base * (isHolder ? HOLDER_MULTIPLIER : 1));
}

export function getOddsForOutcome(odds: MatchOdds, outcome: PredictionOutcome): number {
    if (outcome === 'home') return odds.home;
    if (outcome === 'draw') return odds.draw;
    return odds.away;
}
