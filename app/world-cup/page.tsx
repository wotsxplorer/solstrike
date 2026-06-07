import { Hero } from "./components/Hero";
import { BettingBoard } from "./components/BettingBoard";
import { ScoutInvitePanel } from "@/app/components/referral/ScoutInvitePanel";
import styles from "./degen.module.scss";

export default function WorldCupPage() {
  return (
    <main className={styles.shell}>
      <Hero />
      <section className="mx-auto max-w-6xl px-4 py-6">
        <ScoutInvitePanel compact />
      </section>
      <div id="picks">
        <BettingBoard />
      </div>
    </main>
  );
}
