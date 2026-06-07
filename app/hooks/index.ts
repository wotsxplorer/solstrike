"use client";

import { useCallback, useEffect, useState } from "react";
import { buildSiweMessage } from "@/lib/siwe-message";

/**
 * Real cookie-session auth hook (no external wallet kit — uses the injected
 * EIP-1193 provider, `window.solereum`).
 *
 * Flow: connect → request accounts → fetch a server nonce → sign the EXACT
 * SIWE message with personal_sign → POST to /api/auth/verify, which mints the
 * httpOnly `ss_session` cookie. The wallet is then hydrated from that session.
 *
 * The returned object keeps the SAME shape the legacy `useProfile` stub had so
 * existing consumers (MatchListWrapper, ConnectedBadge) destructure unchanged:
 * { user, isLoggedIn, nftList, onAuthFlow, onProfileFlow }.
 */

interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

declare global {
  interface Window {
    solereum?: Eip1193Provider;
  }
}

interface ProfileUser {
  claimWallet: string;
  // Optional display fields read by ConnectedBadge; unset in cookie-session
  // auth, so the badge falls back to the shortened wallet address.
  username?: string;
  metadata?: { username?: string };
}

interface UseProfileResult {
  user: ProfileUser | null;
  isLoggedIn: boolean;
  nftList: unknown[];
  connecting: boolean;
  onAuthFlow: (open?: boolean) => void | Promise<void>;
  onProfileFlow: (open?: boolean) => void;
  logout: () => Promise<void>;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "include", ...init });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request to ${url} failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function useProfile(): UseProfileResult {
  const [wallet, setWallet] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Hydrate auth state from the existing session cookie on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { wallet } = await getJson<{ wallet: string | null }>(
          "/api/auth/session",
        );
        if (!cancelled && wallet) {
          setWallet(wallet.toLowerCase());
          setIsLoggedIn(true);
        }
      } catch {
        // No/invalid session — stay logged out.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = useCallback(async () => {
    if (connecting) return;

    const provider = typeof window !== "undefined" ? window.solereum : undefined;
    if (!provider) {
      throw new Error(
        "No Solanaeum wallet found. Install MetaMask (or another wallet) to connect.",
      );
    }

    setConnecting(true);
    try {
      // 1. Request the user's account.
      const accounts = (await provider.request({
        method: "sol_requestAccounts",
      })) as string[];
      const address = accounts?.[0];
      if (!address) throw new Error("No account selected.");

      // 2. Get a server-issued nonce (sets the ss_nonce cookie).
      const { nonce } = await getJson<{ nonce: string }>("/api/auth/nonce");

      // 3. Build the EXACT SIWE message and sign it.
      const message = buildSiweMessage(address, nonce);
      const signature = (await provider.request({
        method: "personal_sign",
        params: [message, address],
      })) as string;

      // 4. Verify on the server → mints the ss_session cookie.
      const { wallet } = await getJson<{ ok: boolean; wallet: string }>(
        "/api/auth/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address, signature }),
        },
      );

      setWallet(wallet.toLowerCase());
      setIsLoggedIn(true);
    } finally {
      setConnecting(false);
    }
  }, [connecting]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setWallet(null);
      setIsLoggedIn(false);
    }
  }, []);

  return {
    user: wallet ? { claimWallet: wallet } : null,
    isLoggedIn,
    nftList: [],
    connecting,
    onAuthFlow: connect,
    onProfileFlow: () => {},
    logout,
  };
}
