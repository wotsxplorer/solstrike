import type { PredictionOutcome } from '../match-types';

export interface PredictionRow {
  matchId: string;
  prediction: PredictionOutcome;
}

/** GET url for a wallet's predictions; omits the param when wallet is empty. */
export function buildPredictionsGetUrl(walletAddress: string): string {
  const base = '/api/world-cup/predictions';
  const w = (walletAddress || '').trim().toLowerCase();
  return w ? `${base}?walletAddress=${w}` : base;
}

/** POST body for submitting a single prediction. */
export function buildPredictionPostBody(
  walletAddress: string,
  matchId: string,
  prediction: PredictionOutcome,
): { walletAddress: string; matchId: string; prediction: PredictionOutcome } {
  return {
    walletAddress: (walletAddress || '').trim().toLowerCase(),
    matchId,
    prediction,
  };
}

/**
 * Normalize API rows into a matchId→outcome map.
 * The API returns `matchId` (the old UI bug read `match_id`).
 */
export function normalizePredictions(
  rows: PredictionRow[] | null | undefined,
): Record<string, PredictionOutcome> {
  const map: Record<string, PredictionOutcome> = {};
  for (const r of rows ?? []) {
    if (r?.matchId) map[r.matchId] = r.prediction;
  }
  return map;
}
