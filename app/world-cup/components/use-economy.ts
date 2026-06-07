"use client";

/**
 * SWR hooks over the economy client.
 *
 * Shared KEY CONVENTION (exported below) so any surface can call
 * `mutate(ECONOMY_KEYS.profile)` after a bet/convert/entry and every component
 * reading the balance refreshes at once. Prefer the local `mutate` returned by
 * each hook; use the global `mutate(key)` from 'swr' when refreshing from a
 * component that doesn't itself render the hook.
 */

import useSWR from "swr";
import {
  getProfile,
  getBets,
  getMatches,
  type ProfileSnapshot,
  type ProfileBet,
  type MatchLite,
} from "@/app/lib/economy-client";

/** Stable SWR cache keys shared across every surface. */
export const ECONOMY_KEYS = {
  profile: "economy:profile",
  bets: "economy:bets",
  matches: "economy:matches",
} as const;

/**
 * Live economy snapshot for the signed-in wallet. `profile` is null when
 * unauthenticated (the fetcher returns null on 401), never throwing.
 */
export function useProfile(): {
  profile: ProfileSnapshot | null;
  isLoading: boolean;
  error: unknown;
  mutate: () => Promise<unknown>;
} {
  const { data, error, isLoading, mutate } = useSWR<ProfileSnapshot | null>(
    ECONOMY_KEYS.profile,
    getProfile,
    { revalidateOnFocus: false },
  );
  return {
    profile: data ?? null,
    isLoading,
    error,
    mutate: () => mutate(),
  };
}

/**
 * Placed bets + current point balance. Refreshes when `ECONOMY_KEYS.bets` is
 * mutated. After placing a bet, also mutate `ECONOMY_KEYS.profile` so the
 * header balance updates.
 */
export function useBets(): {
  bets: ProfileBet[];
  points: number;
  isLoading: boolean;
  mutate: () => Promise<unknown>;
} {
  const { data, isLoading, mutate } = useSWR(
    ECONOMY_KEYS.bets,
    getBets,
    { revalidateOnFocus: false },
  );
  return {
    bets: data?.bets ?? [],
    points: data?.points ?? 0,
    isLoading,
    mutate: () => mutate(),
  };
}

/**
 * Canonical fixtures + odds list (from /api/world-cup/predictions -> matches),
 * mapped to MatchLite. Cached under a shared key so all betting surfaces share
 * one request.
 */
export function useMatches(demo = false): {
  matches: MatchLite[];
  isLoading: boolean;
  mutate: () => Promise<unknown>;
} {
  const { data, isLoading, mutate } = useSWR<MatchLite[]>(
    demo ? `${ECONOMY_KEYS.matches}:demo` : ECONOMY_KEYS.matches,
    () => getMatches(demo),
    { revalidateOnFocus: false },
  );
  return {
    matches: data ?? [],
    isLoading,
    mutate: () => mutate(),
  };
}
