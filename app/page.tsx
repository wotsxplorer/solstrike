/**
 * Sol Striker — Solana Football 2026 prediction game LANDING.
 *
 * Server-component shell (lets us export per-page metadata) that composes the
 * interactive client islands:
 *   - LandingHero   : wordmark, pitch, Connect & Enter ($2), + live prize pot
 *                     (HeroPot) folded into the hero as a side column
 *   - LandingFooter : final CTA + "GOAL points have no cash value" note
 *
 * The global SiteHeader (with live balances) is already injected by
 * app/layout.tsx ABOVE {children} — we do NOT render it here.
 *
 * NOTE: this app is Next 14.2.5 (App Router). No Next 16 cache-components /
 * `use cache` directives apply; the page is a plain RSC shell.
 */

import type { Metadata } from "next";
import { LandingHero } from "@/app/components/landing/LandingHero";
import { LandingFooter } from "@/app/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: "SOL STRIKER by Sol Striker · Solana Football 2026",
  description:
    "Bet the World Cup with GOAL points, stack GOAL tickets, and one wallet takes the 90% SOL prize pot. 0.1 SOL to enter.",
};

export default function Home() {
  return (
    <main className="w-full bg-[#080807] text-[#f0f0eb]">
      <LandingHero />
      <LandingFooter />
    </main>
  );
}
