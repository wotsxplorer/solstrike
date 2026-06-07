// End-to-end smoke test for the v2 coin economy over the REAL HTTP API.
//
//   node scripts/e2e-smoke.mjs           (defaults to http://localhost:3007)
//   E2E_BASE=http://localhost:3005 node scripts/e2e-smoke.mjs
//
// Mints a valid ss_session cookie (signed with the app's SESSION_SECRET, exactly
// like lib/session.ts), seeds confirmed entries + grants via the Management API
// (= what /api/campaign/enter does AFTER the on-chain verify, which M4 already
// proved), then drives the player-facing API: profile -> bet -> convert ->
// admin-settle -> profile, asserting balances/idempotency/auth at each step.
// Uses a throwaway test match + wallet and cleans everything up at the end.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SignJWT } from "jose";

function loadEnvLocal() {
  const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
loadEnvLocal();

const BASE = process.env.E2E_BASE || "http://localhost:3007";
const REF = process.env.SUPABASE_PROJECT_REF || "jszuoiymdkdengpioatj";
const PAT = process.env.SUPABASE_PAT;
const SESSION_SECRET = process.env.SESSION_SECRET;
const ADMIN_SECRET = process.env.ADMIN_SECRET;
const WALLET = "0xe2e0000000000000000000000000000000000001";
const MATCH = "e2e-test-match";

if (!PAT || !SESSION_SECRET || !ADMIN_SECRET) {
  console.error("Missing SUPABASE_PAT / SESSION_SECRET / ADMIN_SECRET in .env.local");
  process.exit(2);
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${PAT}`, "Content-Type": "application/json", "User-Agent": "curl/8.4.0" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL ${res.status}: ${text}`);
  return text ? JSON.parse(text) : [];
}

async function mintSession(wallet) {
  const secret = new TextEncoder().encode(SESSION_SECRET);
  return new SignJWT({ wallet }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret);
}

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? `  [${detail}]` : ""}`);
}

async function cleanup() {
  await sql(`
    delete from public.bets         where wallet_address='${WALLET}';
    delete from public.goal_tickets where wallet_address='${WALLET}';
    delete from public.coin_ledger  where wallet_address='${WALLET}';
    delete from public.entries      where wallet_address='${WALLET}';
    delete from public.profiles     where wallet_address='${WALLET}';
    delete from public.matches      where id='${MATCH}';
  `);
}

const j = async (res) => { try { return await res.json(); } catch { return {}; } };

async function main() {
  console.log(`E2E base = ${BASE}\n`);
  await cleanup(); // clean slate

  // seed: throwaway match (future kickoff + odds) + ONE confirmed entry -> the
  // REAL grant path (grant_entry_rewards = what /api/campaign/enter calls after
  // the on-chain verify): +100 coins, +1 purchased GOAL. Then top the balance up
  // to 1200 via apply_coin_delta('adjust') so there are enough coins to also
  // exercise a 1000-coin conversion. (Per-entry grant idempotency + cap are
  // already proven separately in econ-idempotency-test.sql.)
  await sql(`insert into public.matches (id, home_code, home_name, away_code, away_name, kickoff_utc, group_round, status, odds)
    values ('${MATCH}','AAA','Alpha','BBB','Beta', now() + interval '7 days','Group Z','upcoming','{"h2h":{"home":2.0,"draw":3.0,"away":4.0}}'::jsonb)
    on conflict (id) do nothing;`);
  const eid = "eeeeeeee-0000-0000-0000-000000000001";
  await sql(`insert into public.entries (id, wallet_address, tx_hash, chain_id, usd_cents, sol_value_wei, status)
    values ('${eid}','${WALLET}','e2e-tx-1',84532,200,'1000','confirmed') on conflict (id) do nothing;`);
  await sql(`select public.grant_entry_rewards('${WALLET}','${eid}',100,1,20);`);
  await sql(`select public.apply_coin_delta('${WALLET}', 1100, 'adjust', 'e2e-topup');`);

  const cookie = `ss_session=${await mintSession(WALLET)}`;
  const H = { "Content-Type": "application/json", Cookie: cookie };
  const get = (path) => fetch(`${BASE}${path}`, { headers: { Cookie: cookie } });
  const post = (path, body, headers = H) => fetch(`${BASE}${path}`, { method: "POST", headers, body: JSON.stringify(body) });

  // 1. profile after grant + top-up
  const p1 = await j(await get("/api/profile"));
  check("grant: coins=1200 (100 grant + 1100 topup)", p1.coins === 1200, p1.coins);
  check("grant: goalPurchased=1", p1.goalPurchased === 1, p1.goalPurchased);
  check("grant: goalTotal=1", p1.goalTotal === 1, p1.goalTotal);

  // 2. place a bet: 100 coins on home @ 2.0
  const b = await j(await post("/api/bets", { matchId: MATCH, outcome: "home", stake: 100 }));
  check("bet: ok", b.ok === true, JSON.stringify(b));
  check("bet: newBalance=1100 (escrow -100)", b.newBalance === 1100, b.newBalance);
  check("bet: potentialPayout=200 (100*2.0)", b.potentialPayout === 200, b.potentialPayout);

  // 3. list bets
  const bl = await j(await get("/api/bets"));
  const mine = (bl.bets || []).find((x) => x.matchId === MATCH);
  check("bets: listed as pending", mine && mine.status === "pending", mine && mine.status);
  check("bets: coins=1100", bl.coins === 1100, bl.coins);

  // 4. duplicate bet rejected (unique wallet+match)
  const dup = await j(await post("/api/bets", { matchId: MATCH, outcome: "away", stake: 50 }));
  check("bet: duplicate rejected", dup.ok !== true && /already/i.test(dup.error || ""), JSON.stringify(dup));

  // 5. min-bet enforced (stake 5 < 10)
  const low = await j(await post("/api/bets", { matchId: MATCH, outcome: "draw", stake: 5 }));
  check("bet: min-bet enforced", /min bet/i.test(low.error || ""), JSON.stringify(low));

  // 6. convert 1000 coins -> 1 ticket
  const cv = await j(await post("/api/campaign/convert", { tickets: 1 }));
  check("convert: ok", cv.ok === true, JSON.stringify(cv));
  check("convert: newBalance=100 (1100-1000)", cv.newBalance === 100, cv.newBalance);
  check("convert: coinsBurned=1000", cv.coinsBurned === 1000, cv.coinsBurned);

  // 7. over-convert rejected (only 100 coins left)
  const oc = await j(await post("/api/campaign/convert", { tickets: 1 }));
  check("convert: insufficient rejected", oc.ok !== true, JSON.stringify(oc));

  // 8. admin settle: home wins 2-0 -> bet wins, payout 200
  const st = await j(await post("/api/admin/settle", { matchId: MATCH, homeGoals: 2, awayGoals: 0 }, { "Content-Type": "application/json", "x-admin-secret": ADMIN_SECRET }));
  check("settle: ok", st.ok === true, JSON.stringify(st));
  check("settle: result=home, won=1", st.result === "home" && st.won === 1, `won=${st.won} lost=${st.lost}`);

  // 9. settle idempotent (re-run pays nobody new)
  const st2 = await j(await post("/api/admin/settle", { matchId: MATCH, homeGoals: 2, awayGoals: 0 }, { "Content-Type": "application/json", "x-admin-secret": ADMIN_SECRET }));
  check("settle: idempotent (re-run won=0,lost=0)", st2.won === 0 && st2.lost === 0, JSON.stringify(st2));

  // 10. settle unauthorized without secret
  const na = await post("/api/admin/settle", { matchId: MATCH, homeGoals: 1, awayGoals: 1 }, { "Content-Type": "application/json" });
  check("settle: 401 without admin secret", na.status === 401, na.status);

  // 11. final profile: coins 100 + 200 payout = 300; bet won; goal 13
  const pf = await j(await get("/api/profile"));
  check("final: coins=300 (100 + 200 win)", pf.coins === 300, pf.coins);
  check("final: goalTotal=2 (1 purchased + 1 converted)", pf.goalTotal === 2, pf.goalTotal);
  check("final: goalConverted=1", pf.goalConverted === 1, pf.goalConverted);
  check("final: raffleTickets=2", pf.raffleTickets === 2, pf.raffleTickets);
  const fb = (pf.bets || []).find((x) => x.matchId === MATCH);
  check("final: bet won, payout=200", fb && fb.status === "won" && fb.payout === 200, fb && `${fb.status}/${fb.payout}`);

  // 12. unauthenticated profile -> 401
  const un = await fetch(`${BASE}/api/profile`);
  check("auth: unauthenticated profile -> 401", un.status === 401, un.status);

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n=== ${passed}/${results.length} checks passed ===`);

  await cleanup();
  console.log("cleanup: test wallet + match removed (real fixtures untouched)");
  if (passed !== results.length) process.exitCode = 1;
}

main().catch(async (e) => {
  console.error("E2E ERROR:", e?.message || e);
  try { await cleanup(); } catch {}
  process.exitCode = 1;
});
