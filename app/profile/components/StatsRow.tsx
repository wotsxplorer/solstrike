"use client";

/**
 * Stats row (3-up): GOAL point balance, GOAL tickets (big ticket art + small
 * count), and the wallet's current raffle odds.
 */

import type { ProfileSnapshot } from "@/app/lib/economy-client";
import { ACCENT, Card, Eyebrow, Icon } from "./ui";

const POINT_ICON = "/goal-point.webp";
const GOAL_ICON = "/goal-ticket.webp";

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

export function StatsRow({ profile }: { profile: ProfileSnapshot }) {
  const oddsPct = profile.raffleOdds * 100;
  const oddsLabel =
    profile.raffleTotalTickets > 0
      ? oddsPct >= 0.1
        ? `${oddsPct.toFixed(1)}%`
        : `${oddsPct.toFixed(2)}%`
      : "—";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* GOAL points */}
      <Card className="flex flex-col gap-2 p-4">
        <Eyebrow>GOAL Points</Eyebrow>
        <div className="flex items-center gap-2">
          <Icon src={POINT_ICON} size={26} />
          <span className="font-condensed text-4xl font-black leading-none tabular-nums text-[#f0f0eb]">
            {fmt(profile.points)}
          </span>
        </div>
        <p className="text-[11px] text-[#9a9a92]">In-app · play predictions</p>
      </Card>

      {/* GOAL tickets — big ticket art, small count */}
      <Card className="flex flex-col gap-2 p-4">
        <Eyebrow>GOAL Tickets</Eyebrow>
        <div className="flex items-center gap-3">
          <img
            src={GOAL_ICON}
            alt="GOAL raffle ticket"
            className="pointer-events-none select-none"
            style={{
              height: "clamp(80px, 13vw, 104px)",
              width: "auto",
              maxWidth: "70%",
              objectFit: "contain",
              filter: "drop-shadow(0 8px 20px rgba(0,0,0,0.5))",
            }}
          />
          <div className="flex flex-col leading-tight">
            <span className="font-condensed text-3xl font-black tabular-nums text-[#f0f0eb]">
              {fmt(profile.goalTotal)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9a9a92]">
              tickets
            </span>
          </div>
        </div>
      </Card>

      {/* Raffle odds */}
      <Card className="flex flex-col gap-2 p-4">
        <Eyebrow>Raffle Odds</Eyebrow>
        <div className="flex items-baseline gap-1">
          <span
            className="font-condensed text-4xl font-black leading-none tabular-nums"
            style={{ color: ACCENT }}
          >
            {oddsLabel}
          </span>
        </div>
        <p className="text-[11px] text-[#9a9a92]">
          <span className="text-[#f0f0eb]">{fmt(profile.raffleTickets)}</span> of{" "}
          <span className="text-[#f0f0eb]">{fmt(profile.raffleTotalTickets)}</span>{" "}
          tickets in the pool
        </p>
      </Card>
    </div>
  );
}
