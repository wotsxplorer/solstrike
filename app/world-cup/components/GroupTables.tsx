"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { ALL_GROUPS, type Group, type Team } from "../groups";
import { useMatches } from "./use-economy";
import type { MatchLite } from "@/app/lib/economy-client";

const SURFACE = "#0e0e0c";
const BORDER = "#1e1e1c";
const TEXT = "#f0f0eb";
const MUTED = "#737373";
const MUTED_2 = "#a3a3a3";
const ACCENT = "#EC0000";

interface Standing {
  team: Team;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

function blankStanding(team: Team): Standing {
  return { team, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
}

function norm(s: string | undefined | null): string {
  return (s ?? "").trim().toLowerCase();
}

function isCompleted(m: MatchLite): boolean {
  return (
    m.status === "completed" &&
    typeof m.homeGoals === "number" &&
    typeof m.awayGoals === "number"
  );
}

function computeGroup(group: Group, matches: MatchLite[]): Standing[] {
  const byKey = new Map<string, Standing>();
  const rows = group.teams.map(blankStanding);
  for (const row of rows) {
    byKey.set(norm(row.team.name), row);
    byKey.set(norm(row.team.code), row);
  }

  const resolve = (name: string): Standing | undefined =>
    byKey.get(norm(name));

  for (const m of matches) {
    if (!isCompleted(m)) continue;
    const home = resolve(m.homeTeam);
    const away = resolve(m.awayTeam);
    if (!home || !away || home === away) continue;

    const hg = m.homeGoals as number;
    const ag = m.awayGoals as number;

    home.p += 1;
    away.p += 1;
    home.gf += hg;
    home.ga += ag;
    away.gf += ag;
    away.ga += hg;

    if (hg > ag) {
      home.w += 1;
      home.pts += 3;
      away.l += 1;
    } else if (hg < ag) {
      away.w += 1;
      away.pts += 3;
      home.l += 1;
    } else {
      home.d += 1;
      away.d += 1;
      home.pts += 1;
      away.pts += 1;
    }
  }

  return rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.team.code.localeCompare(b.team.code);
  });
}

function fmtGd(gf: number, ga: number): string {
  const gd = gf - ga;
  return gd > 0 ? `+${gd}` : String(gd);
}

const HEAD = "px-2 py-3 text-center font-condensed font-black text-[13px] uppercase tracking-wider";

function GroupCard({ group, matches, index }: { group: Group; matches: MatchLite[]; index: number }) {
  const rows = useMemo(() => computeGroup(group, matches), [group, matches]);
  const anyPlayed = rows.some((r) => r.p > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: index * 0.04 }}
      className="rounded-xl overflow-hidden border"
      style={{ background: SURFACE, borderColor: BORDER }}
    >
      {/* Card header band — dark elevated, matches MatchRow style */}
      <div
        className="flex items-center justify-between px-4 py-2.5 border-b"
        style={{ background: "#151513", borderColor: BORDER }}
      >
        <span
          className="text-xs font-bold uppercase tracking-wider"
          style={{ color: TEXT }}
        >
          Group {group.id}
        </span>
        <span
          className="text-[10px] font-bold uppercase tracking-widest"
          style={{ color: anyPlayed ? ACCENT : MUTED }}
        >
          {anyPlayed ? "Live" : "Not started"}
        </span>
      </div>

      <table className="w-full border-collapse text-sm" style={{ color: TEXT }}>
        <thead>
          <tr className="border-b" style={{ borderColor: BORDER, color: MUTED }}>
            <th className={`${HEAD} text-left pl-3`}>Team</th>
            {(["P", "W", "D", "L", "GD", "Pts"] as const).map((c) => (
              <th
                key={c}
                className={`${HEAD} ${c === "Pts" ? "pr-3" : ""}`}
                style={c === "Pts" ? { color: TEXT } : undefined}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const qualifying = i < 2;
            return (
              <tr
                key={r.team.code}
                className="border-b last:border-b-0 transition-colors hover:bg-[rgba(255,255,255,0.02)]"
                style={{ borderColor: BORDER }}
              >
                <td className="py-3.5 pl-4 pr-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-condensed font-black text-base w-5 text-center flex-shrink-0"
                      style={{ color: qualifying ? ACCENT : MUTED }}
                    >
                      {i + 1}
                    </span>
                    <img
                      src={`https://flagcdn.com/24x18/${r.team.flagCode}.png`}
                      alt={r.team.name}
                      style={{ width: 32, height: 23 }}
                      className="object-cover rounded-[2px] flex-shrink-0"
                      loading="lazy"
                    />
                    <span className="font-condensed font-black uppercase leading-none truncate text-lg">
                      {r.team.code}
                    </span>
                  </div>
                </td>
                <td className="text-center px-2 text-base" style={{ color: MUTED_2 }}>{r.p}</td>
                <td className="text-center px-2 text-base">{r.w}</td>
                <td className="text-center px-2 text-base">{r.d}</td>
                <td className="text-center px-2 text-base">{r.l}</td>
                <td className="text-center px-2 text-base" style={{ color: MUTED_2 }}>
                  {fmtGd(r.gf, r.ga)}
                </td>
                <td className="text-center px-2 pr-4">
                  <span className="font-condensed font-black text-lg">{r.pts}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </motion.div>
  );
}

export function GroupTables() {
  const { matches, isLoading } = useMatches();

  return (
    <motion.section
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className="px-6 py-20 max-w-7xl mx-auto"
    >
      {/* Section opener — eyebrow → title → lead */}
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent mb-3">
        Group Stage
      </p>
      <h2
        className="font-condensed font-black text-5xl uppercase tracking-wide"
        style={{ color: TEXT }}
      >
        Group Standings
      </h2>
      <p className="font-barlow text-sm mt-2 mb-10" style={{ color: MUTED_2 }}>
        {isLoading
          ? "Loading results…"
          : "Win 3 pts · Draw 1 pt · Loss 0. Top 2 from each group advance."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {ALL_GROUPS.map((group, i) => (
          <GroupCard key={group.id} group={group} matches={matches} index={i} />
        ))}
      </div>
    </motion.section>
  );
}

export default GroupTables;
