/**
 * the-odds-api.com (v4) client.
 * FREE plan = 500 req/mo — call sparingly, NO loops.
 *
 * Sport key is env-driven (ODDS_SPORT_KEY) so the same betting/prediction flow
 * can run on any soccer league — e.g. soccer_japan_j_league for beta testing
 * when there are no World Cup fixtures. Defaults to the FIFA World Cup.
 */

const SPORT_KEY = process.env.ODDS_SPORT_KEY || "soccer_fifa_world_cup";
const BASE = "https://api.the-odds-api.com/v4";

export interface H2HOdds {
  home: number;
  draw: number;
  away: number;
}

export interface TotalsOdds {
  line: number;
  over: number;
  under: number;
}

/** Both Teams To Score: Yes / No. */
export interface BttsOdds {
  yes: number;
  no: number;
}

/** Double Chance: 1X (home/draw), 12 (home/away), X2 (draw/away). */
export interface DoubleChanceOdds {
  homeDraw: number;
  homeAway: number;
  drawAway: number;
}

/** A single fixture with prices averaged across all bookmakers. */
export interface WorldCupGame {
  eventId: string;
  homeName: string;
  awayName: string;
  commenceTime: string; // ISO 8601
  h2h?: H2HOdds;
  totals?: TotalsOdds;
  btts?: BttsOdds;
  doubleChance?: DoubleChanceOdds;
}

// ── raw API shapes ──
interface RawOutcome {
  name: string;
  price: number;
  point?: number;
}
interface RawMarket {
  key: string; // 'h2h' | 'totals'
  outcomes: RawOutcome[];
}
interface RawBookmaker {
  markets: RawMarket[];
}
interface RawGame {
  id: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: RawBookmaker[];
}

function avg(nums: number[]): number | undefined {
  if (nums.length === 0) return undefined;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Pick the totals point nearest 2.5 (most-common WC line). */
function nearestLine(points: number[]): number | undefined {
  if (points.length === 0) return undefined;
  return points.reduce((best, p) =>
    Math.abs(p - 2.5) < Math.abs(best - 2.5) ? p : best
  );
}

/**
 * Fetch live FIFA World Cup odds (h2h + totals, EU bookmakers).
 * Aggregates each outcome by AVERAGING decimal prices across bookmakers.
 * Returns one WorldCupGame per fixture.
 */
export async function fetchWorldCupOdds(
  sportKey: string = SPORT_KEY,
  extraMarkets = false,
): Promise<WorldCupGame[]> {
  const apiKey = process.env.ODDS_API_KEY;
  if (!apiKey) throw new Error("Missing ODDS_API_KEY");

  const url =
    `${BASE}/sports/${sportKey}/odds/` +
    `?regions=eu&markets=h2h,totals&oddsFormat=decimal&apiKey=${apiKey}`;

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`the-odds-api odds ${res.status}: ${body.slice(0, 300)}`);
  }

  const raw: RawGame[] = await res.json();

  const games = raw.map((game) => {
    // h2h accumulators keyed by outcome bucket
    const homePrices: number[] = [];
    const drawPrices: number[] = [];
    const awayPrices: number[] = [];

    // totals: choose the line nearest 2.5 first, then average over/under at that line
    const linePoints: number[] = [];
    // collect over/under prices per line so we can average the chosen line
    const overByLine = new Map<number, number[]>();
    const underByLine = new Map<number, number[]>();

    for (const bk of game.bookmakers ?? []) {
      for (const market of bk.markets ?? []) {
        if (market.key === "h2h") {
          for (const o of market.outcomes ?? []) {
            if (o.name === game.home_team) homePrices.push(o.price);
            else if (o.name === game.away_team) awayPrices.push(o.price);
            else if (o.name === "Draw") drawPrices.push(o.price);
          }
        } else if (market.key === "totals") {
          for (const o of market.outcomes ?? []) {
            if (o.point == null) continue;
            linePoints.push(o.point);
            if (o.name === "Over") {
              const arr = overByLine.get(o.point) ?? [];
              arr.push(o.price);
              overByLine.set(o.point, arr);
            } else if (o.name === "Under") {
              const arr = underByLine.get(o.point) ?? [];
              arr.push(o.price);
              underByLine.set(o.point, arr);
            }
          }
        }
      }
    }

    let h2h: H2HOdds | undefined;
    const home = avg(homePrices);
    const draw = avg(drawPrices);
    const away = avg(awayPrices);
    if (home != null && draw != null && away != null) {
      h2h = {
        home: Number(home.toFixed(2)),
        draw: Number(draw.toFixed(2)),
        away: Number(away.toFixed(2)),
      };
    }

    let totals: TotalsOdds | undefined;
    const line = nearestLine(linePoints);
    if (line != null) {
      const over = avg(overByLine.get(line) ?? []);
      const under = avg(underByLine.get(line) ?? []);
      if (over != null && under != null) {
        totals = {
          line,
          over: Number(over.toFixed(2)),
          under: Number(under.toFixed(2)),
        };
      }
    }

    return {
      eventId: game.id,
      homeName: game.home_team,
      awayName: game.away_team,
      commenceTime: game.commence_time,
      h2h,
      totals,
    } as WorldCupGame;
  });

  // Additional markets (BTTS, Double Chance) only exist on the per-event
  // endpoint, so they cost one extra call per fixture. Best-effort: a failure
  // for one game just leaves that game without those markets. Gated behind
  // `extraMarkets` so the big WC sync doesn't burn the 500/mo quota.
  if (extraMarkets) {
    for (const g of games) {
      try {
        const ex = await fetchEventExtraMarkets(
          apiKey,
          sportKey,
          g.eventId,
          g.homeName,
          g.awayName,
        );
        if (ex.btts) g.btts = ex.btts;
        if (ex.doubleChance) g.doubleChance = ex.doubleChance;
      } catch (e) {
        console.warn(`[odds-api] extra markets failed for ${g.eventId}:`, e);
      }
    }
  }

  return games;
}

/** Fetch + average BTTS and Double Chance for one fixture (per-event endpoint). */
async function fetchEventExtraMarkets(
  apiKey: string,
  sportKey: string,
  eventId: string,
  homeName: string,
  awayName: string,
): Promise<{ btts?: BttsOdds; doubleChance?: DoubleChanceOdds }> {
  const url =
    `${BASE}/sports/${sportKey}/events/${eventId}/odds/` +
    `?regions=eu&markets=btts,double_chance&oddsFormat=decimal&apiKey=${apiKey}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return {};
  const game: RawGame = await res.json();

  const yes: number[] = [];
  const no: number[] = [];
  const homeDraw: number[] = [];
  const homeAway: number[] = [];
  const drawAway: number[] = [];
  const home = homeName.toLowerCase();
  const away = awayName.toLowerCase();

  for (const bk of game.bookmakers ?? []) {
    for (const market of bk.markets ?? []) {
      if (market.key === "btts") {
        for (const o of market.outcomes ?? []) {
          if (o.name === "Yes") yes.push(o.price);
          else if (o.name === "No") no.push(o.price);
        }
      } else if (market.key === "double_chance") {
        for (const o of market.outcomes ?? []) {
          const n = o.name.toLowerCase();
          const hasHome = n.includes(home);
          const hasAway = n.includes(away);
          const hasDraw = n.includes("draw");
          if (hasHome && hasDraw) homeDraw.push(o.price);
          else if (hasAway && hasDraw) drawAway.push(o.price);
          else if (hasHome && hasAway) homeAway.push(o.price);
        }
      }
    }
  }

  let btts: BttsOdds | undefined;
  const y = avg(yes);
  const n = avg(no);
  if (y != null && n != null) {
    btts = { yes: Number(y.toFixed(2)), no: Number(n.toFixed(2)) };
  }

  let doubleChance: DoubleChanceOdds | undefined;
  const hd = avg(homeDraw);
  const ha = avg(homeAway);
  const da = avg(drawAway);
  if (hd != null && ha != null && da != null) {
    doubleChance = {
      homeDraw: Number(hd.toFixed(2)),
      homeAway: Number(ha.toFixed(2)),
      drawAway: Number(da.toFixed(2)),
    };
  }

  return { btts, doubleChance };
}
