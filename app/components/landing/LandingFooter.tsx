"use client";

import { useRouter } from "next/navigation";

export function LandingFooter() {
  const router = useRouter();
  return (
    <section className="relative overflow-hidden bg-[#C8FF00] px-5 py-12 text-[#080803] md:px-10">
      <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle,#080803_1px,transparent_1px)] [background-size:8px_8px]" />
      <div className="relative mx-auto flex max-w-[1440px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.24em]">Last whistle energy</p>
          <h2 className="mt-2 max-w-4xl text-[clamp(38px,7vw,92px)] font-black uppercase leading-[0.78] tracking-[-0.07em]">
            Stop admiring the slip. Pick a side.
          </h2>
        </div>
        <button
          type="button"
          onClick={() => router.push("/world-cup")}
          className="w-full border border-[#080803] bg-[#080803] px-8 py-5 text-[16px] font-black uppercase tracking-[0.04em] text-[#EEE8D8] shadow-[9px_9px_0_rgba(0,0,0,.28)] transition-transform hover:-translate-y-1 md:w-auto"
        >
          Browse matches
        </button>
      </div>
    </section>
  );
}
