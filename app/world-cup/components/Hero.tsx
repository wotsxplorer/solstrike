"use client";

import { useEffect, useState } from "react";
import { KICKOFF_DATE } from "../data";
import styles from "../degen.module.scss";

function getTimeLeft(target: Date) {
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0 };
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    mins: Math.floor((diff % 3_600_000) / 60_000),
    secs: Math.floor((diff % 60_000) / 1000),
  };
}

function CountBlock({ value, label }: { value: number; label: string }) {
  return (
    <div className={styles.countBlock}>
      <strong suppressHydrationWarning>{String(value).padStart(2, "0")}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Hero() {
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    setMounted(true);
    setTime(getTimeLeft(KICKOFF_DATE));
    const id = window.setInterval(() => setTime(getTimeLeft(KICKOFF_DATE)), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className={styles.hero} id="entry">
      <div>
        <div className={styles.badgeRail}>
          <span className={styles.badge}>Player-powered Trophy Vault</span>
          <span className={styles.badge}>Solana only</span>
          <span className={styles.badge}>Football degeneracy</span>
        </div>
        <p className={styles.kicker}>World Cup 2026 prediction pit</p>
        <h1 className={styles.title}>
          SOL
          <span>STRIKER</span>
        </h1>
        <p className={styles.copy}>
          Buy entry for 0.1 SOL. Treasury clips 10% for ops and flywheel. The
          remaining 90% feeds the player vault. Then grind match markets
          with GOAL points and try to sit on top when the whistle dies.
        </p>
        <div className={styles.ctaRow}>
          <a className={styles.primaryCta} href="#board">Browse live markets</a>
          <a className={styles.secondaryCta} href="#economics">Read the split</a>
        </div>
      </div>

      <aside className={styles.heroTicket} aria-label="Sol Striker entry economics">
        <div className={styles.ticketTop}>
          <span>Entry ticket</span>
          <span>Valid: WC26</span>
        </div>
        <div className={styles.ticketPrice}>0.1 SOL</div>
        <div className={styles.ticketGrid}>
          <div className={styles.ticketCell}><strong>90%</strong><span>to player vault</span></div>
          <div className={styles.ticketCell}><strong>10%</strong><span>treasury flywheel</span></div>
          <div className={styles.ticketCell}><strong>100</strong><span>max shots / wallet</span></div>
          <div className={styles.ticketCell}><strong>104</strong><span>matches to sweat</span></div>
        </div>
        <div className={styles.countdown} suppressHydrationWarning>
          <CountBlock value={mounted ? time.days : 0} label="days" />
          <CountBlock value={mounted ? time.hours : 0} label="hrs" />
          <CountBlock value={mounted ? time.mins : 0} label="min" />
          <CountBlock value={mounted ? time.secs : 0} label="sec" />
        </div>
      </aside>
    </section>
  );
}
