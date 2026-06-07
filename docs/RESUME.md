# Sol Striker — Resume / Handoff (2026-06-03)

> Read this + `docs/CAMPAIGN-DESIGN.md` first. This file = where we are, what's next, how to run. No secrets here (they live in `.env.local`, gitignored).

## What this is
Standalone **World Cup 2026 degen raffle + prediction** app for the Sol Striker NFT project. Goal = **exposure**, not revenue. Repo: **anonwebber/sol-striker** (private, branch `main`). Local: `C:\Users\preet\Downloads\Cursor\sol-striker`. Stack: Next 14.2.5 (App Router) + Supabase + SIWE + viem, deploy target Vercel. Branding/assets copied 1:1 from the reference app app (`C:\Users\preet\Downloads\Cursor\sol-striker-reference`).

## ⏩ SESSION 2 (2026-06-04) — UI polish + E2E verified (read this first)
v2 steps 1–6 shipped in `8ba5b7f`; a 2nd round of UI changes landed on top (committed this session). **Diff vs the step-1–6 build:**
- **Landing `/`**: hero is now **two columns** — copy/CTAs left, **live prize pot right** (`app/components/landing/HeroPot.tsx`). The standalone prize section is **gone** (deleted `PrizeTeaser.tsx`). **All decorative NFT jerseys removed** (hero floating collage + deleted `JerseyStrip.tsx`) — the *match-row* team jerseys in `/world-cup` stay (functional). Hero has a red **"ⓘ How the game works"** chip under the CTAs that smooth-scrolls to `#how-it-works`.
- **How-it-works guide** (`HowItWorks.tsx`, on `/`): 3 cards, **bigger GOAL + Striker-point images** (52px). Copy corrected to match the app: GOAL **capped at 20/wallet**, Striker points **staking** (win = stake×odds, miss = lose stake, **min bet 10**).
- **Profile `/profile`**: **coins→GOAL conversion REMOVED from the UI** (`CoinActions.tsx` = only "Buy entry · $2"). **Backend kept intact** (`/api/campaign/convert` + `convertCoinsToTickets`) → one-line re-enable later. GOAL stat = **big ticket image + small count** (`StatsRow.tsx`, 3-up with Coins + Raffle Odds).
- **E2E PASSED 24/24**: `node scripts/e2e-smoke.mjs` drives the real HTTP API (mints a `ss_session`) through entry-grant → bet → settle → convert-guard → profile, then cleans up. `scripts/check-matches.sql` → 72 fixtures, all with odds, all future kickoffs. `scripts/apply-sql.mjs <file.sql>` applies any SQL via the Management API.
- ⚠ **Conversion is OFF in the UI** but the economy section below + CAMPAIGN-DESIGN.md still describe it as "locked". Intentional ("not needed yet"), not deleted.

### How to run a PERSISTENT local server
A server started inside a tool call dies at turn-end. For one that survives, launch it **detached in its own window**:
```powershell
Start-Process cmd -ArgumentList '/k','cd /d "C:\Users\preet\Downloads\Cursor\sol-striker" && npm run dev' -WindowStyle Normal
```
→ open **http://localhost:3001**. Stale port? `Get-NetTCPConnection -LocalPort 3001 | %{ Stop-Process -Id $_.OwningProcess -Force }`.

### Env added this session (`.env.local`, gitignored)
- `SUPABASE_PAT` (sbp_… Management-API token). **⚠ ROTATE IT** — it was pasted in chat. Regenerate: https://supabase.com/dashboard/account/tokens
- `ADMIN_SECRET` — guards `POST /api/admin/settle` (header `x-admin-secret`).

## The locked economy (v2 — see CAMPAIGN-DESIGN.md for full detail)
Three currencies: **SOL** ($2-worth entry, real, → pot) · **GOAL tickets** (raffle entries, the prize is 90% SOL prize) · **Striker points** (in-app, no cash value, used to bet predictions).
- Connect wallet → buy **$2-worth-SOL entry** → creates profile + grants **1 GOAL ticket + 100 Striker points**. Buy more: each $2 = +1 GOAL + 100 coins, **cap 20 *purchased* GOAL/account**.
- **Predict by staking coins** at live odds (fixed-odds): correct → +stake×odds coins, wrong → −stake. Min bet 10 coins. (Coins have no cash value → legal gameplay.)
- **Convert coins → GOAL tickets**: 1,000 coins = 1 ticket *[dial]*, **uncapped** (extra to the 20 purchased).
- All GOAL tickets equal → **flat commit-reveal raffle**, pot = 0 seeded SOL seed + entries, SOL-denominated, paid in SOL **after the final**. Entries (purchases) open **until the semi-finals**; coin play + conversion continue to the final.
- **Profile**: pfp upload + name + tag; coin balance, GOAL ticket count + raffle odds, bet history (won/lost/pending).
- **UI = sportsbook style, football only (NO left sidebar)**: matches-by-date + Win-Draw-Win odds + bet slip; World Cup group tables (A–L); landing page; profile dashboard. Sol Striker branding.

## State — what's BUILT & verified (commits on main)
- **M1** ✅ standalone app + branding 1:1 + 49 jerseys (`fafa051`, `cd72da0`).
- **M2** ✅ live WC fixtures + odds from the-odds-api → Supabase `matches` (72 matches), team-flag aliases (`ab75426`, `0328b41`).
- **M3** ✅ SIWE auth (nonce→sign→verify→`ss_session` cookie) + per-wallet W/D/L prediction persistence; server-derived identity (closed the spoofable-JWT hole) (`550a893`).
- **M4** ✅ **$2-worth-of-NATIVE-SOL entry** on Solana Devnet (on-chain verify, idempotent `entries` ledger) + live `/prize` page (seed 90% SOL prize, countdown) (`5df202f`). **VERIFIED LIVE**: a real Solana Devnet entry grew the pot 2.0000→2.0011 SOL; row recorded in Supabase.
- **V2 ECONOMY (steps 1–6)** ✅ built + build-verified (`next build` clean, 13/13 jest pass):
  - **Schema** `0003_economy.sql` + `0004_atomic_grant_settle.sql` — **APPLIED + VERIFIED LIVE** (4 new tables, entries grant cols, `apply_coin_delta` RPC, `avatars` bucket). Atomic `grant_entry_rewards` / `settle_match` plpgsql fns (one-tx → idempotent). **Idempotency PROVEN**: grant×2 → 1 credit, settle×2 → 1 payout (test in `scripts/econ-idempotency-test.sql`, cleaned up).
  - **Backend**: `lib/economy.ts` (dials) + `lib/economy-db.ts` (atomic helpers). Routes: `/api/campaign/enter` (now grants on all 3 paths), `/api/bets` (POST/GET), `/api/admin/settle` (x-admin-secret), `/api/campaign/convert`, `/api/profile` (GET) + `/api/profile/update` + `/api/profile/avatar`.
  - **UI** (Sol Striker-branded, no left sidebar, real tokens only): global `SiteHeader` (wallet + live coin/GOAL balances) in `layout.tsx`; `/` landing (3-currency how-it-works + live pot); `/world-cup` sportsbook (matches→odds→bet slip, kickoff lock); `/profile` dashboard (pfp/name/tag, balances, convert, buy-more, bet history); self-fetching `GroupTables` A–L. `public/goal-ticket.png` wired; `public/striker-point.svg` = **placeholder** (swap for final art).
  - **Foundation**: `app/lib/economy-client.ts`, `app/lib/wallet-entry.ts`, `app/world-cup/components/use-economy.ts` (SWR; `mutate(ECONOMY_KEYS.profile)` to refresh balances everywhere).
  - **Tooling**: `scripts/apply-sql.mjs <file>` applies any `.sql` via the Management API (reads `SUPABASE_PAT` from `.env.local`).

## State — what's NEXT
Steps 1–6 of the v2 rebuild are DONE. Remaining:
- **M6**: ✅ BUILT + live-rehearsed on Solana Devnet (design changed from commit-reveal → **on-chain Chainlink VRF, zero-custody "Design B"**). Contract `SolStrikerRaffleRegistry` (Foundry, 13 tests) records tickets + draws a VRF winner; the treasury still holds + pays the pot (contract holds NO funds). Entry + convert routes register tickets on-chain best-effort (idempotent by ref); `/prize` reads live draw state. **Production contract: `0x5c3b6E63e1bB3043A9aCD7787ECE641B6F506A0F`** (Solana Devnet, Open, operator=`0x26f3491104FdfEd4A5879E2537B0BB3d0d503F59`, closeTime 1783987200 = 2026-07-14). Full register→draw→winner cycle was rehearsed on a now-burned throwaway (`0xa33b…3BB7`) — real VRF fulfillment confirmed. **Remaining: (1) add the production contract as a consumer at vrf.chain.link** (one UI step), (2) push the 4 new env vars to Vercel, (3) pre-mainnet security gate (`/codex challenge`), (4) mainnet flip (real LINK + multisig treasury + chainId 8453 coordinator/keyHash). Draw is triggered after the final via `POST /api/admin/raffle-draw` (x-admin-secret). ⚠️ Surfaced + fixed a real bug: Next.js fetch-caches viem RPC reads → added `fetchOptions:{cache:'no-store'}` to `lib/chain.ts`.
- **M7**: automate settlement — the-odds-api `/scores` cron → `settleMatch` (manual `/api/admin/settle` works now for testing).
- **Known nits (non-blocking)**: `GroupTables` resolves standings by team NAME, but `groups.ts` rosters and `data.ts`/DB names are two universes — reconcile to one source (drive off codes) before group results matter. `BetSlip` relies on the server `betting closed` reject at the exact kickoff edge (row-level lock + server guard already cover it). Swap `public/striker-point.svg` placeholder.
- **New env** (in `.env.local`, gitignored): `SUPABASE_PAT` (Management API), `ADMIN_SECRET` (for `/api/admin/settle` + `/api/admin/raffle-draw`). **M6 raffle:** `RAFFLE_CONTRACT_ADDRESS`, `OPERATOR_PRIVATE_KEY`, `NEXT_PUBLIC_OPERATOR_ADDRESS` (operator wallet `0x26f3…3F59` is a fresh testnet key, deployer=owner=operator). Optional dial overrides: `ENTRY_GOAL_GRANT`, `ENTRY_COINS_GRANT`, `PURCHASED_GOAL_CAP`, `MIN_COIN_BET`, `COINS_PER_TICKET`. Deploy config (deploy-time only, not app runtime): `VRF_COORDINATOR`, `VRF_SUB_ID`, `VRF_KEY_HASH`, `CLOSE_TIME`, `OPERATOR_ADDRESS`, `NATIVE_PAYMENT`.

## Infra
- **Supabase**: project "Sol Striker", ref `jszuoiymdkdengpioatj` (Oregon). Tables so far: `matches`, `predictions`, `entries`. Migrations in `supabase/migrations/`.
  - **Run DDL via Management API** (no DB password needed): POST `https://api.supabase.com/v1/projects/jszuoiymdkdengpioatj/database/query` with `Authorization: Bearer <SUPABASE_PAT>` + body `{"query": "..."}`. **GOTCHA:** Cloudflare blocks `python-urllib`'s UA → set header `User-Agent: curl/8.4.0`. (PAT is a Supabase personal access token; ask the user to paste a fresh `sbp_…` token in the new session — not stored in repo.)
  - App uses `@supabase/supabase-js` `getServiceClient()` in `lib/supabase.ts` (service_role bypasses RLS). RLS is ON; reads/writes go through server routes.
- **Data**: the-odds-api, sport `soccer_fifa_world_cup` (h2h+totals odds + `/scores`). FREE plan = 500 req/mo (frugal; ~$30/mo at launch). NOTE: API-Football has NO WC odds — do not use it.
- **Chain**: Solana Devnet testnet for dev (chainId 84532), native SOL entry (no USDC). Treasury (dev, generated) `0xbCc03fe443821cF04C934eE0EeA14dFF430D0C77`. Flip to Base mainnet + real treasury (multisig) at launch.
- **Secrets** in `.env.local` (gitignored): ODDS_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SESSION_SECRET, SOLANA_RPC_URL, TREASURY_PUBKEY/PRIVATE_KEY, ENTRY_PRICE_USD_CENTS, SEED_PRIZE_SOL, ENTRIES_CLOSE_AT. (Present locally; NOT in git. If `.env.local` is missing on a fresh machine, the user must re-provide.)

## How to run
- `cd sol-striker && npm install` (no Prisma → machine default node is fine; no x64 dance needed).
- `npm run dev` (script uses `-p 3001`; or `npx next dev -p <free port>`). Visit `/world-cup`, `/prize`.
- Build: `npm run build`. Tests: `npx jest` (jest configured; `@/` alias mapped).

## Gotchas / lessons
- **Tailwind phantom tokens**: `text-text-primary`, `bg-bg-surface`, `border-border-subtle`, `text-text-muted`, `font-900` are used by copied components but NOT defined in `tailwind.config.ts` → they resolve to no-ops. For new UI use the REAL tokens (`accent`/#EC0000, `font-condensed`, `font-black`) + explicit hex from `app/styles/landing.module.scss` (surface `#0e0e0c`, border `#1e1e1c`, text `#f0f0eb`, muted `#9a9a92`).
- **Next 14 = synchronous `cookies()`** — ignore the vercel hook's "await cookies()" (that's Next 16). Build confirms.
- Use a free port for dev (3000/3001 may have stale servers). Kill stale node dev servers if ports are stuck.
- Working style (user): keep workflows tightly scoped (3 phases), **never use Sonnet for agents (Opus only)**, run substantive work as **Workflow** so the user gets `/workflows` live progress, **verify before recommending any paid service**, build on testnet/free then pay at launch, report assertion-by-assertion with commit hashes. Cost-conscious — don't over-orchestrate.
