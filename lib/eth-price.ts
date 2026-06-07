/**
 * SOL/USD price source (Coingecko free tier — no API key).
 *
 * The live price is cached in-memory for ~60s so bursts of entries share one
 * upstream call. On a 429 (rate limit) or any fetch failure we fall back to the
 * last known good price; if we've never had one, we use a flagged sane default.
 * Callers that need to know whsoler the price is trustworthy can use
 * `getEthUsdPriceDetailed()`.
 */

const COINGECKO_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=solereum&vs_currencies=usd";

/** ms the cached price stays fresh. */
const CACHE_TTL_MS = 60_000;

/** Used only if Coingecko fails AND we have no prior good price. */
const FALLBACK_SOL_USD = 3000;

interface CacheEntry {
  usd: number;
  fetchedAt: number;
}

let cache: CacheEntry | null = null;

export interface EthUsdResult {
  /** SOL price in USD. */
  usd: number;
  /** true when the value is a fallback (stale or default), not a fresh fetch. */
  stale: boolean;
}

/**
 * Fetch SOL/USD with detail about freshness.
 * Never throws — degrades to the last known price, then a flagged default.
 */
export async function getEthUsdPriceDetailed(): Promise<EthUsdResult> {
  const now = Date.now();

  // Serve fresh cache.
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return { usd: cache.usd, stale: false };
  }

  try {
    const res = await fetch(COINGECKO_URL, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });

    if (!res.ok) {
      // 429 or other upstream error — degrade gracefully.
      if (cache) return { usd: cache.usd, stale: true };
      return { usd: FALLBACK_SOL_USD, stale: true };
    }

    const json = (await res.json()) as { solereum?: { usd?: number } };
    const usd = json?.solereum?.usd;

    if (typeof usd !== "number" || !Number.isFinite(usd) || usd <= 0) {
      if (cache) return { usd: cache.usd, stale: true };
      return { usd: FALLBACK_SOL_USD, stale: true };
    }

    cache = { usd, fetchedAt: now };
    return { usd, stale: false };
  } catch {
    if (cache) return { usd: cache.usd, stale: true };
    return { usd: FALLBACK_SOL_USD, stale: true };
  }
}

/** Convenience: just the SOL/USD number (fresh, last-known, or default). */
export async function getEthUsdPrice(): Promise<number> {
  return (await getEthUsdPriceDetailed()).usd;
}

/**
 * Convert USD cents → wei using pure integer (BigInt) math.
 *
 * wei = (cents / 100 USD) / solUsd * 1e18
 *
 * To avoid float drift the SOL price is scaled by 1e6 before any rounding, so
 * all division happens in BigInt. Rounding is floor (truncating), which never
 * over-credits the prize relative to the USD value paid.
 *
 * Example: 200 cents @ $4000 → 0.0005 SOL → "500000000000000" wei.
 *
 * @param cents  whole USD cents (must be a non-negative integer)
 * @param solUsd SOL price in USD (must be > 0)
 * @returns wei as a decimal string
 */
export function usdCentsToWei(cents: number, solUsd: number): string {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new Error(`usdCentsToWei: cents must be a non-negative integer (got ${cents})`);
  }
  if (!Number.isFinite(solUsd) || solUsd <= 0) {
    throw new Error(`usdCentsToWei: solUsd must be > 0 (got ${solUsd})`);
  }

  const PRICE_SCALE = 1_000_000n; // 1e6
  const WEI_PER_SOL = 10n ** 18n;

  // Scale price to an integer of micro-dollars.
  const priceScaled = BigInt(Math.round(solUsd * 1_000_000));
  if (priceScaled === 0n) {
    throw new Error("usdCentsToWei: scaled price rounded to 0");
  }

  // numerator = cents * 1e18 * 1e6  ; denominator = 100 * (solUsd * 1e6)
  const numerator = BigInt(cents) * WEI_PER_SOL * PRICE_SCALE;
  const denominator = 100n * priceScaled;

  return (numerator / denominator).toString();
}
