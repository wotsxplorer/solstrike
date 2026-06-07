"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { connectAndSignIn, buyEntry, getConnectedWallet, hasSolanaWallet } from "@/app/lib/wallet-entry";
import { ECONOMY_KEYS } from "@/app/world-cup/components/use-economy";
import { HeroPot } from "@/app/components/landing/HeroPot";
import { ScoutInvitePanel } from "@/app/components/referral/ScoutInvitePanel";

const ACCENT = "#C8FF00";
const HOT = "#FF4D00";

type Phase = "idle" | "connecting" | "entering";

function MiniSlip({ label, value, tone = "lime" }: { label: string; value: string; tone?: "lime" | "hot" | "ink" }) {
  const color = tone === "hot" ? HOT : tone === "ink" ? "#EEE8D8" : ACCENT;
  return (
    <div className="relative overflow-hidden border border-[#2b2a22] bg-[#11100c] px-4 py-3 shadow-[6px_6px_0_#000]">
      <div className="absolute -right-6 -top-6 h-14 w-14 rounded-full border border-[#35331f]" />
      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#7f7a68]">{label}</p>
      <p className="mt-1 font-black uppercase leading-none tracking-[-0.04em] text-[clamp(24px,3vw,38px)]" style={{ color }}>{value}</p>
    </div>
  );
}

export function LandingHero() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = phase !== "idle";

  const refreshEconomy = useCallback(async () => {
    await Promise.all([mutate(ECONOMY_KEYS.profile), mutate(ECONOMY_KEYS.bets), mutate("landing:pot")]);
  }, []);

  const onEnter = useCallback(async () => {
    if (busy) return;
    setError("");
    setNotice("");

    if (!hasSolanaWallet()) {
      setError("Connect wallet first: install Phantom or Solflare to buy a Match Ticket.");
      return;
    }

    const existing = await getConnectedWallet();
    if (!existing) {
      setNotice("Connect wallet first — sign the Scout Pass to continue.");
      setPhase("connecting");
      const signIn = await connectAndSignIn();
      if ("error" in signIn) {
        setError(signIn.error);
        setPhase("idle");
        return;
      }
      await refreshEconomy();
    }

    setPhase("entering");
    setNotice("Confirm the 0.1 SOL Match Ticket in your wallet.");
    const res = await buyEntry();
    if ("error" in res) {
      setError(res.error);
      setPhase("idle");
      return;
    }

    await refreshEconomy();
    if (res.grants) {
      setNotice(`Entry locked — +${res.grants.goalGranted} GOAL ticket, +${res.grants.pointsGranted} rush points.`);
    }
    setPhase("idle");
    router.push("/world-cup");
  }, [busy, refreshEconomy, router]);

  const ctaLabel = phase === "connecting" ? "Sign Scout Pass…" : phase === "entering" ? "Buying Match Ticket…" : "Buy Match Ticket · 0.1 SOL";

  return (
    <section className="relative isolate min-h-[calc(100vh-56px)] overflow-hidden bg-[#080803] text-[#EEE8D8]">
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_72%_12%,rgba(200,255,0,0.22),transparent_28%),radial-gradient(circle_at_16%_78%,rgba(255,77,0,0.20),transparent_32%),linear-gradient(135deg,#080803_0%,#111005_48%,#1b1309_100%)]" />
      <div className="absolute inset-0 -z-10 opacity-[0.22] [background-image:linear-gradient(90deg,rgba(238,232,216,.18)_1px,transparent_1px),linear-gradient(rgba(238,232,216,.12)_1px,transparent_1px)] [background-size:54px_54px] [transform:skewY(-7deg)_scale(1.2)]" />
      <div className="absolute left-[-9vw] top-[12vh] -z-10 h-[54vw] w-[54vw] rounded-full border-[22px] border-[#C8FF00]/20" />
      <div className="absolute bottom-[-18vh] right-[-7vw] -z-10 h-[38vw] w-[38vw] rotate-12 border-[18px] border-[#FF4D00]/25" />
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.14] [background-image:radial-gradient(circle,#EEE8D8_1px,transparent_1px)] [background-size:7px_7px]" />

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-5 py-10 md:px-10 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
        <div className="relative flex min-h-[680px] flex-col justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="border border-[#C8FF00] bg-[#C8FF00] px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-[#080803] shadow-[4px_4px_0_#000]">Solana football raffle</span>
            <span className="border border-[#3c3725] px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-[#a49d88]">Player-powered Trophy Vault</span>
          </div>

          <div className="mt-12">
            <p className="mb-4 max-w-xl -rotate-1 bg-[#EEE8D8] px-4 py-2 text-[13px] font-black uppercase tracking-[0.2em] text-[#080803] shadow-[7px_7px_0_#000] md:inline-block">
              Matchday market for terminally online fans
            </p>
            <h1 className="max-w-[920px] font-black uppercase leading-[0.72] tracking-[-0.085em] text-[clamp(76px,13.5vw,190px)]">
              SOL<br />STRIKER
            </h1>
            <div className="mt-6 flex max-w-3xl flex-wrap items-end gap-4">
              <p className="max-w-[650px] text-[clamp(18px,2.25vw,30px)] font-black uppercase leading-[0.95] tracking-[-0.04em] text-[#EEE8D8]">
                Buy Match Tickets. Stack shots on goal. One Striker rips the 90% SOL Trophy Vault.
              </p>
              <div className="rotate-2 border border-[#FF4D00] bg-[#FF4D00] px-3 py-2 text-[13px] font-black uppercase text-[#080803] shadow-[5px_5px_0_#000]">
                10% Club side funds Scout rewards
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <MiniSlip label="Match Ticket" value="0.1 SOL" />
            <MiniSlip label="Trophy Vault" value="90%" tone="hot" />
            <MiniSlip label="Max shots" value="100" tone="ink" />
          </div>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onEnter}
              disabled={busy}
              className="group relative inline-flex min-h-[64px] items-center justify-center overflow-hidden border border-[#C8FF00] bg-[#C8FF00] px-8 text-[18px] font-black uppercase tracking-[-0.02em] text-[#080803] shadow-[9px_9px_0_#000] transition-transform hover:-translate-y-1 disabled:opacity-60"
            >
              <span className="absolute inset-y-0 left-[-40%] w-[28%] -skew-x-12 bg-white/45 transition-all duration-500 group-hover:left-[130%]" />
              {ctaLabel}
            </button>
            <button
              type="button"
              onClick={() => router.push("/world-cup")}
              className="inline-flex min-h-[64px] items-center justify-center border border-[#3c3725] bg-[#151208] px-8 text-[15px] font-black uppercase tracking-[0.08em] text-[#EEE8D8] shadow-[7px_7px_0_#000] transition-colors hover:border-[#EEE8D8]"
            >
              Scout Fixtures
            </button>
          </div>

          <div className="min-h-[24px] pt-5">
            {error ? <p className="font-black uppercase text-[#FF4D00]">{error}</p> : null}
            {notice ? <p className="font-black uppercase text-[#C8FF00]">{notice}</p> : null}
          </div>
        </div>

        <aside className="relative lg:pt-16">
          <div className="absolute -left-8 top-4 hidden rotate-[-8deg] border border-[#EEE8D8] bg-[#080803] px-4 py-2 text-[12px] font-black uppercase tracking-[0.18em] text-[#EEE8D8] shadow-[5px_5px_0_#000] lg:block">
            Live Trophy Vault
          </div>
          <HeroPot />
          <div className="mt-6">
            <ScoutInvitePanel />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {[
              ["Club Treasury", "0.01 SOL / ticket"],
              ["Trophy Vault", "0.09 SOL / ticket"],
              ["Scout Pass", "Assist chain ready"],
              ["Match Ticket", "+1 shot on goal"],
            ].map(([a, b]) => (
              <div key={a} className="border border-[#2b2a22] bg-[#0f0d07] p-4 shadow-[5px_5px_0_#000]">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#7f7a68]">{a}</p>
                <p className="mt-1 text-[18px] font-black uppercase leading-none text-[#EEE8D8]">{b}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
