"use client";

/**
 * "How it works" — explains the THREE currencies of the campaign with one card
 * each. Pure presentation (no data), but a client component so it can live in
 * the same tree as the interactive hero without a server/client seam.
 *
 *   1. SOL       — the real $2 entry that grows the prize pot.
 *   2. GOAL ticket (public/goal-ticket.png) — raffle chances at the grand prize.
 *   3. GOAL point (public/goal-point.webp) — play predictions at live
 *      odds. NO cash value.
 *
 * NOTE on icons: globals.scss declares a global `img { width: 100% }` AFTER the
 * tailwind utilities, so .w-* / .h-* are overridden. Every <img> here sets an
 * explicit inline width/height (same pattern SiteHeader uses).
 */

const ACCENT = "#EC0000";

interface Currency {
  step: string;
  title: string;
  body: string;
  /** Emoji glyph OR image src; image wins if `img` is set. */
  glyph?: string;
  img?: { src: string; alt: string; placeholder?: boolean };
  footnote: string;
}

const CURRENCIES: Currency[] = [
  {
    step: "01",
    title: "SOL entry",
    img: { src: "/solereum.svg", alt: "Solanaeum" },
    body: "Pay the real $2 entry in SOL. Every entry is added straight to the prize pot — it is the only thing that grows the pot.",
    footnote: "0.1 SOL · Solana Devnet",
  },
  {
    step: "02",
    title: "GOAL tickets",
    img: { src: "/goal-ticket.webp", alt: "GOAL raffle ticket" },
    body: "Each entry grants 1 GOAL ticket — your raffle entry for the 90% SOL prize grand prize — capped at 20 tickets per wallet. Every ticket is one equal shot in the final draw.",
    footnote: "Raffle entry · max 20 per wallet",
  },
  {
    step: "03",
    title: "GOAL points",
    img: {
      src: "/goal-point.webp",
      alt: "GOAL point",
      placeholder: false,
    },
    body: "Each entry also drops 100 GOAL points. Stake them on World Cup match outcomes at live odds — win and you bank stake × odds, miss and you lose the stake. Points only, no cash value.",
    footnote: "Stake to predict · min bet 10",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="w-full scroll-mt-24 bg-[#080807] px-5 py-16 md:px-8 md:py-24"
      aria-labelledby="how-it-works-heading"
    >
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-12 max-w-[680px]">
          <span
            className="text-[12px] font-bold uppercase tracking-[0.24em]"
            style={{ color: ACCENT }}
          >
            How it works
          </span>
          <h2
            id="how-it-works-heading"
            className="mt-2 font-condensed text-[clamp(36px,6vw,64px)] font-black uppercase leading-[0.92] tracking-tight text-[#f0f0eb]"
          >
            Three currencies. One pot.
          </h2>
          <p className="mt-4 text-[15px] font-medium leading-relaxed text-[#9a9a92]">
            SOL grows the prize. GOAL tickets buy you raffle odds. GOAL points
            let you play the matches. Here is exactly how they connect.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {CURRENCIES.map((c) => (
            <CurrencyCard key={c.step} currency={c} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CurrencyCard({ currency }: { currency: Currency }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[14px] border border-[#1e1e1c] bg-[#151513] p-7 transition-colors duration-200 hover:border-[#424240]">

      {/* Large decorative step number — cropped into top-right corner */}
      <span
        className="pointer-events-none absolute -top-4 -right-3 font-condensed font-black leading-none select-none transition-colors duration-200"
        style={{
          fontSize: "clamp(160px, 50%, 280px)",
          color: "#2a2a27",
          lineHeight: 1,
        }}
        aria-hidden="true"
      >
        {currency.step}
      </span>

      {/* Icon box */}
      <span
        className="relative flex h-[78px] w-[78px] items-center justify-center rounded-[14px] border border-[#2e2e2c] bg-[#0e0e0c]"
        aria-hidden={Boolean(currency.glyph)}
      >
        {currency.img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currency.img.src}
            alt={currency.img.alt}
            width={52}
            height={52}
            className="object-contain"
            style={{ width: 52, height: 52 }}
          />
        ) : (
          <span
            className="font-condensed text-[40px] font-black leading-none"
            style={{ color: ACCENT }}
          >
            {currency.glyph}
          </span>
        )}
      </span>

      <h3 className="mt-6 font-condensed text-[30px] font-black uppercase leading-none tracking-tight text-[#f0f0eb]">
        {currency.title}
      </h3>
      <p className="mt-3 flex-1 text-[14px] font-medium leading-relaxed text-[#a3a3a3]">
        {currency.body}
      </p>

      <div className="mt-6 flex items-center gap-2 border-t border-[#1e1e1c] pt-4">
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: ACCENT }}
        />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9a9a92]">
          {currency.footnote}
        </span>
        {currency.img?.placeholder ? (
          <span className="ml-auto text-[9px] font-semibold uppercase tracking-[0.12em] text-[#737373]">
            art = placeholder
          </span>
        ) : null}
      </div>
    </article>
  );
}
