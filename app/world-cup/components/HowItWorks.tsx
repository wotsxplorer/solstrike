"use client";

import { motion } from "framer-motion";

const RULES = [
  {
    number: "01",
    text: "Connect with Discord or X — it's free, no wallet needed. Once you're in, you can make picks on all 104 matches across the tournament. Sol Striker NFT holders get a 1.5× multiplier on every correct call.",
  },
  {
    number: "02",
    text: "Each match card shows three buttons: the home team to win, a draw, or the away team to win. Pick one. You can change your mind as many times as you like right up until kickoff — the moment the match starts, your pick locks. Results are based on 90 minutes only. Extra time and penalties don't count.",
  },
  {
    number: "03",
    text: "Points are calculated from the live odds at kickoff: odds × 100, rounded to a whole number. A heavy favourite winning pays 130 pts. A massive upset pays 800+. There's no cap — calling the right result on a shock win is how you climb the board.",
  },
  {
    number: "04",
    text: "Every pick unlocks a Sol Striker jersey image for that nation. Download it or share it straight to X. 48 designs, one per qualified team. Show Striker FC your call before kickoff.",
  },
  {
    number: "05",
    text: "Your points feed into three live leaderboards at once: Tournament (runs the full six weeks, never resets), Weekly (resets every Monday — prize for the weekly winner), and Match Day (resets daily, bragging rights only). Every correct pick counts on all three simultaneously.",
  },
  {
    number: "06",
    text: "If a match is postponed before kickoff, all predictions for that match are voided — no points awarded, none deducted. If a match is abandoned after kickoff, the outcome will be determined by a team decision made before the tournament begins and announced in advance.",
  },
];

export function HowItWorks() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className="px-6 py-20 max-w-7xl mx-auto"
      id="how-it-works"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent mb-3">Rules</p>
      <h2 className="font-condensed font-black text-5xl text-text-primary tracking-wide uppercase">
        HOW IT WORKS
      </h2>
      <p className="text-text-secondary text-sm mb-8 font-barlow">
        Free to play. 104 matches. Points that actually mean somsoling.
      </p>

      <div className="flex flex-col">
        {RULES.map((rule) => (
          <div
            key={rule.number}
            className="flex items-start gap-6 py-5 border-b border-border-subtle"
          >
            <span className="font-condensed font-black text-4xl text-text-primary leading-none flex-shrink-0 w-10">
              {rule.number}
            </span>
            <p className="text-text-secondary text-sm leading-relaxed pt-1 font-barlow">
              {rule.text}
            </p>
          </div>
        ))}
      </div>
    </motion.section>
  );
}
