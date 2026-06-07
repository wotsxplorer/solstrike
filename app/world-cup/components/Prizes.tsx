"use client";

import { motion } from "framer-motion";
import { PRIZES } from "../data";
import type { PrizeCard } from "../types";

function Card({ card, index }: { card: PrizeCard; index: number }) {
  const isFirst = index === 0;
  return (
    <div
      className={`bg-bg-surface px-5 py-5 flex flex-col items-center gap-2 border transition-colors hover:border-[rgba(236,0,0,0.3)] rounded-[10px] ${
        isFirst ? "border-[rgba(236,0,0,0.4)]" : "border-border-subtle"
      }`}
    >
      <span className={`font-condensed font-bold text-sm tracking-[0.15em] uppercase ${isFirst ? "text-accent" : "text-text-muted"}`}>
        {card.place}
      </span>
      <span className="font-condensed font-black text-5xl text-text-primary">{card.numeral}</span>
      <span className="text-text-secondary text-sm font-barlow">{card.prize}</span>
    </div>
  );
}

export function Prizes() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className="px-6 py-20 max-w-7xl mx-auto"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent mb-3">Rewards</p>
      <h2 className="font-condensed font-black text-5xl text-text-primary tracking-wide uppercase">PRIZES</h2>
      <p className="text-text-secondary text-sm mb-8 font-barlow">
        Top 3 on the final leaderboard after the World Cup Final on July 19.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PRIZES.map((card, i) => (
          <Card key={card.place} card={card} index={i} />
        ))}
      </div>
    </motion.section>
  );
}
