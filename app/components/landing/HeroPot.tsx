"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { getPot, type CampaignPot } from "@/app/lib/economy-client";

const LIME = "#C8FF00";
const HOT = "#FF4D00";

function breakdown(ms: number) {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    done: clamped <= 0,
  };
}

const pad = (n: number) => n.toString().padStart(2, "0");

function useCountdown(closesAt: string | undefined) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => {
    if (!closesAt || now === null) return null;
    const target = new Date(closesAt).getTime();
    if (Number.isNaN(target)) return null;
    return breakdown(target - now);
  }, [closesAt, now]);
}

function formatSol(potSol: string | undefined): string {
  if (!potSol) return "0.000";
  const n = Number(potSol);
  if (Number.isNaN(n)) return potSol;
  return n.toFixed(3);
}

function countdownText(cd: ReturnType<typeof breakdown> | null): string {
  if (cd === null) return "loading";
  if (cd.done) return "closed";
  return `${cd.days}D ${pad(cd.hours)}H ${pad(cd.minutes)}M`;
}

export function HeroPot() {
  const { data: pot } = useSWR<CampaignPot | null>("landing:pot", getPot, {
    revalidateOnFocus: false,
    refreshInterval: 30_000,
  });
  const cd = useCountdown(pot?.closesAt);
  const potSol = formatSol(pot?.potSol);
  const entries = pot?.entries ?? 0;

  return (
    <div className="relative overflow-hidden border border-[#3a361f] bg-[#111006] p-5 shadow-[14px_14px_0_#000] md:p-7">
      <div className="absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#C8FF00_0_18px,#080803_18px_30px,#FF4D00_30px_42px)]" />
      <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full border-[20px] border-[#C8FF00]/15" />
      <div className="absolute -bottom-24 -left-20 h-56 w-56 rotate-12 border-[16px] border-[#FF4D00]/15" />

      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#7f7a68]">Trophy Vault</p>
            <h2 className="mt-2 max-w-[12ch] text-[clamp(34px,5vw,68px)] font-black uppercase leading-[0.78] tracking-[-0.075em] text-[#EEE8D8]">
              90% of Match Tickets. Player-powered.
            </h2>
          </div>
          <div className="rotate-3 bg-[#C8FF00] px-3 py-2 text-right text-[#080803] shadow-[5px_5px_0_#000]">
            <p className="text-[10px] font-black uppercase tracking-[0.18em]">Club side</p>
            <p className="text-2xl font-black leading-none">10%</p>
          </div>
        </div>

        <div className="mt-8 border border-[#2b2a22] bg-[#080803] p-5 shadow-[8px_8px_0_#000]">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#7f7a68]">Live vault</p>
          <div className="mt-2 flex items-end gap-3">
            <span className="font-black leading-none tracking-[-0.08em] text-[clamp(60px,9vw,118px)]" style={{ color: LIME }}>
              {potSol}
            </span>
            <span className="mb-2 text-[24px] font-black uppercase text-[#EEE8D8]">SOL</span>
          </div>
          <div className="mt-3 h-3 overflow-hidden bg-[#201d10]">
            <div className="h-full w-[64%] bg-[repeating-linear-gradient(90deg,#C8FF00_0_12px,#FF4D00_12px_18px)]" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-[#EEE8D8] p-4 text-[#080803] shadow-[6px_6px_0_#000]">
            <p className="text-[10px] font-black uppercase tracking-[0.2em]">Match Tickets</p>
            <p className="mt-1 text-4xl font-black leading-none tracking-[-0.05em]">{entries.toLocaleString("en-US")}</p>
          </div>
          <div className="border border-[#FF4D00] bg-[#1a0d05] p-4 shadow-[6px_6px_0_#000]">
            <p className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: HOT }}>Clock</p>
            <p className="mt-2 text-2xl font-black uppercase leading-none text-[#EEE8D8]">{countdownText(cd)}</p>
          </div>
        </div>

        <p className="mt-5 max-w-[58ch] text-[13px] font-bold leading-relaxed text-[#a49d88]">
          Every Match Ticket is enforced onchain: 0.09 SOL to the Trophy Vault, 0.01 SOL to the Club side and Scout rewards.
        </p>
      </div>
    </div>
  );
}
