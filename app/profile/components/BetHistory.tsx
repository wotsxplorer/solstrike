"use client";

/**
 * Bet history table from profile.bets (already newest-first from the snapshot
 * read model). Columns: match, pick, stake, odds, status, payout. Status is
 * color-coded (pending / won / lost / void). Empty state when there are none.
 */

import type { ProfileBet } from "@/app/lib/economy-client";
import { ACCENT, Card, Eyebrow, Icon } from "./ui";

const POINT_ICON = "/goal-point.webp";

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

const OUTCOME_LABEL: Record<string, string> = {
  home: "Home",
  draw: "Draw",
  away: "Away",
  over: "Over",
  under: "Under",
  yes: "BTTS Yes",
  no: "BTTS No",
  home_draw: "Home/Draw",
  home_away: "Home/Away",
  draw_away: "Draw/Away",
};

function statusColor(status: string): string {
  switch (status) {
    case "won":
      return "#8DC63F"; // success green (tailwind success token)
    case "lost":
      return ACCENT; // accent red
    case "void":
      return "#9a9a92";
    default:
      return "#f0f0eb"; // pending
  }
}

function matchLabel(bet: ProfileBet): string {
  if (bet.homeName && bet.awayName) {
    return `${bet.homeName} v ${bet.awayName}`;
  }
  return bet.matchId;
}

function StatusBadge({ status }: { status: string }) {
  const color = statusColor(status);
  return (
    <span
      className="inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em]"
      style={{ color, borderColor: `${color}55` }}
    >
      {status}
    </span>
  );
}

export function BetHistory({ bets }: { bets: ProfileBet[] }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#1e1e1c] px-5 py-4">
        <Eyebrow>Bet History</Eyebrow>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9a9a92]">
          {bets.length} {bets.length === 1 ? "bet" : "bets"}
        </span>
      </div>

      {bets.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
          <p className="font-condensed text-2xl font-black uppercase text-[#f0f0eb]">
            No bets yet
          </p>
          <p className="max-w-[320px] text-[13px] text-[#9a9a92]">
            Head to{" "}
            <a
              href="/world-cup"
              className="font-semibold underline-offset-2 hover:underline"
              style={{ color: ACCENT }}
            >
              Play
            </a>{" "}
            and place a point bet at the live odds.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9a9a92]">
                  <th className="px-5 py-2.5 font-bold">Match</th>
                  <th className="px-3 py-2.5 font-bold">Pick</th>
                  <th className="px-3 py-2.5 text-right font-bold">Stake</th>
                  <th className="px-3 py-2.5 text-right font-bold">Odds</th>
                  <th className="px-3 py-2.5 font-bold">Status</th>
                  <th className="px-5 py-2.5 text-right font-bold">Payout</th>
                </tr>
              </thead>
              <tbody>
                {bets.map((bet) => (
                  <tr
                    key={bet.id}
                    className="border-t border-[#1e1e1c] text-[13px]"
                  >
                    <td className="px-5 py-3 font-semibold text-[#f0f0eb]">
                      {matchLabel(bet)}
                    </td>
                    <td className="px-3 py-3 text-[#9a9a92]">
                      {OUTCOME_LABEL[bet.outcome] ?? bet.outcome}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#f0f0eb]">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Icon src={POINT_ICON} size={13} />
                        {fmt(bet.stake)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#9a9a92]">
                      {bet.oddsAtBet.toFixed(2)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={bet.status} />
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {bet.status === "won" ? (
                        <span
                          className="font-bold"
                          style={{ color: statusColor("won") }}
                        >
                          +{fmt(bet.payout)}
                        </span>
                      ) : (
                        <span className="text-[#9a9a92]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="flex flex-col md:hidden">
            {bets.map((bet) => (
              <li
                key={bet.id}
                className="flex flex-col gap-2 border-t border-[#1e1e1c] px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[#f0f0eb]">
                    {matchLabel(bet)}
                  </span>
                  <StatusBadge status={bet.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#9a9a92]">
                  <span>
                    Pick:{" "}
                    <span className="text-[#f0f0eb]">
                      {OUTCOME_LABEL[bet.outcome] ?? bet.outcome}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    Stake:{" "}
                    <Icon src={POINT_ICON} size={12} />
                    <span className="tabular-nums text-[#f0f0eb]">
                      {fmt(bet.stake)}
                    </span>
                  </span>
                  <span>
                    Odds:{" "}
                    <span className="tabular-nums text-[#f0f0eb]">
                      {bet.oddsAtBet.toFixed(2)}
                    </span>
                  </span>
                  {bet.status === "won" ? (
                    <span>
                      Payout:{" "}
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: statusColor("won") }}
                      >
                        +{fmt(bet.payout)}
                      </span>
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
