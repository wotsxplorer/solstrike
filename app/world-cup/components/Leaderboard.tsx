"use client";

import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import type { MatchLeaderRow, LeaderboardScope } from "../match-types";
import { getLeaderboardDateRange } from "@/app/lib/world-cup-match-utils";

const RANK_COLORS: Record<number, string> = {
  1: "#D4A843",
  2: "#A1A1A1",
  3: "#B87333",
};

const TABS: { scope: LeaderboardScope; label: string }[] = [
  { scope: "tournament", label: "Tournament" },
  { scope: "weekly",     label: "Weekly" },
  { scope: "matchday",   label: "Match Day" },
];

function Avatar({ username, avatar }: { username: string; avatar?: string }) {
  if (avatar) {
    return (
      <img
        src={avatar}
        alt={username}
        className="w-7 h-7 rounded-full border border-border-subtle flex-shrink-0 object-cover"
      />
    );
  }
  return (
    <div className="w-7 h-7 bg-bg-elevated border border-border-subtle flex items-center justify-center flex-shrink-0 rounded-full">
      <span className="text-[10px] text-text-muted font-bold">
        {username.slice(0, 2).toUpperCase()}
      </span>
    </div>
  );
}

function Row({ entry }: { entry: MatchLeaderRow }) {
  const rankColor = RANK_COLORS[entry.rank] ?? "#f0f0eb";
  return (
    <div
      className={`grid grid-cols-[32px_1fr_auto_auto] gap-x-3 items-center px-4 py-3 border-b border-border-subtle hover:bg-[rgba(255,255,255,0.02)] transition-colors ${
        entry.isCurrentUser
          ? "bg-[rgba(236,0,0,0.06)] border-l-[3px] border-l-accent pl-[13px]"
          : ""
      }`}
    >
      <span className="font-condensed font-bold text-lg" style={{ color: rankColor }}>
        {entry.rank}
      </span>
      <div className="flex items-center gap-2 min-w-0">
        <Avatar username={entry.username} />
        <span className="text-text-secondary text-sm font-barlow truncate">{entry.username}</span>
        {entry.isCurrentUser && (
          <span className="text-[10px] text-accent font-black uppercase tracking-wider flex-shrink-0">
            YOU
          </span>
        )}
      </div>
      <span className="text-text-muted text-sm font-barlow">
        {entry.correctPredictions}/{entry.totalPredictions}
      </span>
      <span className="font-condensed font-bold text-xl text-text-primary text-right">
        {entry.totalPoints}
      </span>
    </div>
  );
}

function getScopeSubtitle(scope: LeaderboardScope): string | null {
  const range = getLeaderboardDateRange(scope);
  if (!range) return null;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  if (scope === "matchday") return fmt(range.start);
  return `${fmt(range.start)} – ${fmt(new Date(new Date(range.end).getTime() - 1).toISOString())}`;
}

export function Leaderboard() {
  const [scope, setScope] = useState<LeaderboardScope>("tournament");
  const [entries, setEntries] = useState<MatchLeaderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/world-cup/match-leaderboard?scope=${scope}`)
      .then((r) => {
        if (!r.ok) throw new Error("not ok");
        return r.json();
      })
      .then((json) => {
        setEntries(json.entries ?? []);
        setLoading(false);
      })
      .catch(() => {
        setEntries([]);
        setLoading(false);
      });
  }, [scope]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className="px-6 py-20 max-w-7xl mx-auto"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent mb-3">Rankings</p>
      <h2 className="font-condensed font-black text-5xl text-text-primary tracking-wide uppercase">
        LEADERBOARD
      </h2>
      <p className="text-text-secondary text-sm mb-6 font-barlow">
        Updated after every match.
      </p>

      {/* Tabs */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <div className="flex gap-1 bg-bg-elevated rounded-lg p-1">
          {TABS.map(({ scope: s, label }) => (
            <button
              key={s}
              onClick={() => setScope(s)}
              className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-colors ${
                scope === s
                  ? "bg-bg-surface text-text-primary shadow-sm"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {getScopeSubtitle(scope) && (
          <span className="text-xs text-text-muted font-barlow">{getScopeSubtitle(scope)}</span>
        )}
      </div>

      <div className="border border-border-subtle rounded-[10px] overflow-hidden">
        {/* Column headers */}
        <div className="grid grid-cols-[32px_1fr_auto_auto] gap-x-3 px-4 py-2 bg-bg-surface">
          <span className="text-text-muted text-[10px] font-bold uppercase tracking-wider">#</span>
          <span className="text-text-muted text-[10px] font-bold uppercase tracking-wider">PLAYER</span>
          <span className="text-text-muted text-[10px] font-bold uppercase tracking-wider">CORRECT</span>
          <span className="text-text-muted text-[10px] font-bold uppercase tracking-wider text-right">PTS</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-text-muted text-sm font-barlow">Loading…</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-text-muted text-sm font-barlow">
            No predictions yet — be the first!
          </div>
        ) : (
          entries.map((entry) => <Row key={entry.walletAddress} entry={entry} />)
        )}
      </div>
    </motion.section>
  );
}
