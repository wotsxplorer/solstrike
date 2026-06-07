"use client";

import useSWR from "swr";

interface ReferralSnapshot {
  code: string;
  link: string;
  worldCupLink: string;
  rewardLamports: string;
  referredCount: number;
  paidRewards: number;
  paidLamports: string;
}

async function fetcher(url: string): Promise<ReferralSnapshot | null> {
  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!res.ok) return null;
  return res.json() as Promise<ReferralSnapshot>;
}

function sol(lamports: string): string {
  return (Number(lamports) / 1e9).toFixed(3);
}

export function ScoutInvitePanel({ compact = false }: { compact?: boolean }) {
  const { data, mutate } = useSWR("/api/referral", fetcher);

  const copy = async (value: string) => {
    await navigator.clipboard?.writeText(value).catch(() => undefined);
    await mutate();
  };

  return (
    <div className="border border-[#C8FF00]/70 bg-[#101207] p-4 shadow-[6px_6px_0_#000]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#C8FF00]">Scout invite</p>
          <h3 className="mt-1 text-2xl font-black uppercase leading-none text-[#EEE8D8]">Earn 0.001 SOL assists</h3>
        </div>
        <span className="border border-[#FF4D00] bg-[#FF4D00] px-2 py-1 text-[10px] font-black uppercase text-[#080803]">1%</span>
      </div>

      {data ? (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="border border-[#2b2a22] bg-[#080803] p-3">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#7f7a68]">Your code</p>
              <p className="mt-1 break-all text-lg font-black text-[#C8FF00]">{data.code}</p>
            </div>
            <div className="border border-[#2b2a22] bg-[#080803] p-3">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#7f7a68]">Paid assists</p>
              <p className="mt-1 text-lg font-black text-[#EEE8D8]">{data.paidRewards}</p>
            </div>
            <div className="border border-[#2b2a22] bg-[#080803] p-3">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#7f7a68]">Earned</p>
              <p className="mt-1 text-lg font-black text-[#EEE8D8]">{sol(data.paidLamports)} SOL</p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => copy(data.worldCupLink)}
              className="min-h-[44px] flex-1 border border-[#C8FF00] bg-[#C8FF00] px-4 text-sm font-black uppercase text-[#080803]"
            >
              Copy World Cup invite
            </button>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`I’m scouting strikers for SOL STRIKER. Enter with my code ${data.code}: ${data.worldCupLink}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center border border-[#3c3725] bg-[#151208] px-4 text-sm font-black uppercase text-[#EEE8D8]"
            >
              Share on X
            </a>
          </div>
          {!compact ? <p className="mt-3 text-xs font-bold uppercase text-[#7f7a68]">Your referral is paid on-chain from the Club side when their Match Ticket lands.</p> : null}
        </>
      ) : (
        <p className="mt-4 text-sm font-black uppercase text-[#7f7a68]">Connect wallet to mint your Scout code and invite link.</p>
      )}
    </div>
  );
}
