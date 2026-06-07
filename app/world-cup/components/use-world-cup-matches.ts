'use client';

import useSWR from 'swr';
import type { Match, PredictionOutcome } from '../match-types';
import {
  buildPredictionsGetUrl,
  normalizePredictions,
  type PredictionRow,
} from './predictions-client';

interface PredictionsApiResponse {
  predictions: PredictionRow[];
  matches: Match[];
}

const getJson = async (url: string): Promise<PredictionsApiResponse> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`predictions fetch failed: ${r.status}`);
  return r.json();
};

/**
 * Single source of match data for the world-cup page.
 * `walletAddress` empty => matches load anonymously, no picks.
 */
export function useWorldCupMatches(walletAddress: string): {
  matches: Match[];
  predictions: Record<string, PredictionOutcome>;
  isLoading: boolean;
  refresh: () => void;
} {
  const { data, isLoading, mutate } = useSWR(
    buildPredictionsGetUrl(walletAddress),
    getJson,
    { revalidateOnFocus: false },
  );

  return {
    matches: data?.matches ?? [],
    predictions: normalizePredictions(data?.predictions),
    isLoading,
    refresh: () => mutate(),
  };
}
