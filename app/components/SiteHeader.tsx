"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useProfile } from "@/app/world-cup/components/use-economy";
import { connectAndSignIn, getConnectedWallet } from "@/app/lib/wallet-entry";

const INK = "#111009";
const PAPER = "#efe2bd";
const FIELD = "#b8ff31";
const LINE = "rgba(239,226,189,0.22)";

const NAV = [
  { label: "Markets", href: "/world-cup#board" },
  { label: "Entry: 0.1 SOL", href: "/world-cup#entry" },
  { label: "Vault split", href: "/world-cup#economics" },
] as const;

function shortWallet(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 5)}…${addr.slice(-4)}` : addr;
}

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

export function SiteHeader() {
  const pathname = usePathname();
  const { profile, mutate } = useProfile();
  const [wallet, setWallet] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getConnectedWallet().then((w) => {
      if (!cancelled) setWallet(w);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (profile?.wallet) setWallet(profile.wallet.toLowerCase());
  }, [profile?.wallet]);

  useEffect(() => setMenuOpen(false), [pathname]);

  const onConnect = useCallback(async () => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await connectAndSignIn();
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setWallet(res.wallet);
      await mutate();
    } finally {
      setBusy(false);
    }
  }, [busy, mutate]);

  const onDisconnect = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      setWallet(null);
      setError("");
      setBusy(false);
      await mutate();
    }
  }, [busy, mutate]);

  const connected = Boolean(wallet);

  return (
    <header className="sticky top-0 z-[80] w-full" style={{ background: "rgba(17,16,9,0.92)", borderBottom: `1px solid ${LINE}`, backdropFilter: "blur(10px)" }}>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
        <a href="/world-cup" className="group flex items-center gap-3 text-left no-underline">
          <span className="grid h-9 w-9 place-items-center border text-[15px] font-black" style={{ borderColor: PAPER, background: FIELD, color: INK, boxShadow: "4px 4px 0 rgba(0,0,0,0.42)" }}>S</span>
          <span className="leading-none">
            <span className="block text-[15px] font-black uppercase tracking-[0.08em]" style={{ color: PAPER }}>Sol Striker</span>
            <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.22em]" style={{ color: "#9f906b" }}>player-powered · 90/10 vault</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV.map(({ label, href }) => (
            <a key={href} href={href} className="px-3 py-2 text-[11px] font-black uppercase tracking-[0.14em] no-underline transition-colors hover:text-[#b8ff31]" style={{ color: PAPER }}>
              {label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {connected && profile ? <BalancePills points={profile.points} goal={profile.goalTotal} /> : null}
          {connected ? (
            <div className="flex items-center gap-2">
              <span className="border px-2.5 py-1 text-[11px] font-bold" style={{ borderColor: LINE, color: PAPER, background: "rgba(239,226,189,0.06)" }}>{shortWallet(wallet as string)}</span>
              <button type="button" onClick={onDisconnect} disabled={busy} className="text-[10px] font-black uppercase tracking-[0.14em] disabled:opacity-50" style={{ color: "#9f906b" }}>Exit</button>
            </div>
          ) : (
            <button type="button" onClick={onConnect} disabled={busy} className="px-4 py-2 text-[12px] font-black uppercase tracking-[0.12em] disabled:opacity-50" style={{ background: FIELD, color: INK, boxShadow: "4px 4px 0 rgba(0,0,0,0.4)" }}>
              {busy ? "Connecting" : "Connect wallet"}
            </button>
          )}
        </div>

        <button type="button" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} className="grid h-10 w-10 place-items-center border text-xl md:hidden" style={{ borderColor: LINE, color: PAPER, background: "rgba(239,226,189,0.06)" }}>
          {menuOpen ? "×" : "≡"}
        </button>
      </div>

      {menuOpen ? (
        <div className="border-t px-4 py-4 md:hidden" style={{ borderColor: LINE, background: "rgba(17,16,9,0.98)" }}>
          <nav className="flex flex-col gap-1">
            {NAV.map(({ label, href }) => (
              <a key={href} href={href} className="py-2 text-[12px] font-black uppercase tracking-[0.14em] no-underline" style={{ color: PAPER }}>{label}</a>
            ))}
          </nav>
          <div className="mt-3 border-t pt-3" style={{ borderColor: LINE }}>
            {connected ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-bold" style={{ color: PAPER }}>{shortWallet(wallet as string)}</span>
                <button type="button" onClick={onDisconnect} disabled={busy} className="text-[11px] font-black uppercase tracking-[0.12em] disabled:opacity-50" style={{ color: "#9f906b" }}>Exit</button>
              </div>
            ) : (
              <button type="button" onClick={onConnect} disabled={busy} className="w-full px-4 py-3 text-[12px] font-black uppercase tracking-[0.12em] disabled:opacity-50" style={{ background: FIELD, color: INK }}>
                {busy ? "Connecting" : "Connect wallet"}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {error ? <div className="border-t px-4 py-1.5 text-center text-[11px]" style={{ borderColor: LINE, color: FIELD }}>{error}</div> : null}
    </header>
  );
}

function BalancePills({ points, goal }: { points: number; goal: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="border px-2.5 py-1 text-[11px] font-black tabular-nums" title="GOAL points" style={{ borderColor: LINE, color: PAPER, background: "rgba(239,226,189,0.06)" }}>
        {fmt(points)} <span style={{ color: "#9f906b" }}>PTS</span>
      </span>
      <span className="border px-2.5 py-1 text-[11px] font-black tabular-nums" title="GOAL tickets" style={{ borderColor: LINE, color: FIELD, background: "rgba(184,255,49,0.08)" }}>
        {fmt(goal)} <span style={{ color: "#9f906b" }}>GOAL</span>
      </span>
    </div>
  );
}
