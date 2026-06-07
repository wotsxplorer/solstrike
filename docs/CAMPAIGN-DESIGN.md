# Sol Striker — Campaign Design (v2, supersedes the reference app-era spec)

**Date:** 2026-06-03 · **App:** standalone `sol-striker` (Next 14, Supabase, SIWE, viem) · **Chain:** Base (Sepolia for dev → mainnet at launch), native SOL.

## Goal
Solana Football 2026 campaign to maximize **Sol Striker exposure** (not revenue). Every $2 recycles into the prize pot. A sportsbook/betting-book *look* over an in-app-coin prediction game + a real-SOL raffle.

## Three currencies
| Thing | What | Money value |
|---|---|---|
| **SOL** | the $2-worth entry (real, on Base) → grows the prize pot | real |
| **GOAL tickets** | raffle entries = chances at the **90% SOL prize** grand prize | none (a chance) |
| **Striker points** | in-app currency used to *play predictions* | **none** (pure gameplay) |

## Flow
1. **Landing page** — short "what is Sol Striker" + "how the game works".
2. **Connect wallet → buy a $2-worth-SOL entry** → creates a **profile** (linked wallet) and grants **1 GOAL ticket + 100 Striker points**.
3. **Buy more entries** — each $2-SOL = **+1 GOAL ticket + 100 coins**, **capped at 20 *purchased* GOAL tickets/account**.
4. **Predict with Striker points** (sportsbook UI, football only — no left sidebar): stake coins on a match outcome at its live odds.
5. **Convert accumulated coins → more raffle tickets** (extra, **uncapped**).
6. **Profile/dashboard**: pfp + name + tag; GOAL tickets, coin balance, bet history (won/lost/pending), odds.
7. Tournament ends → **flat commit-reveal raffle** across ALL GOAL tickets → one winner takes the whole pot.

## Mechanics (locked)
- **Entry:** $2-worth of native SOL at click-time price (Coingecko), sent to treasury (= pot contribution). Grant: 1 GOAL + 100 coins. Purchased-GOAL cap **20/account**.
- **Coin bet (fixed-odds):** stake `N` coins (min **10**) on `home|draw|away` at the match's live odds. On settle: **correct → +N×odds coins** (profit N×(odds−1)); **wrong → −N** (stake lost). Bet locks at kickoff; settles from final result. Coins have **no cash value** → betting them is gameplay, not gambling.
- **Coins → GOAL tickets:** **1,000 coins = 1 ticket** *[dial]*, **uncapped**, additional to the 20 purchased. Conversion is one-way (burn coins → mint ticket).
- **Raffle:** every GOAL ticket (purchased + converted) is **one equal chance** — no multipliers. **Entries (purchases) open until the semi-finals; coin play + conversion continue to the final; draw + payout after the FINAL.** Commit-reveal fairness; pot = **0 seeded SOL seed + Σ entries**, SOL-denominated, paid in SOL.
- **Profile:** pfp upload, display name, tag (e.g. `@handle`). Shows balances + full bet book.

## Data model (Supabase)
- `profiles`: wallet_address PK (lowercased), username, tag, pfp_url, striker_points (balance, int), created_at, updated_at.
- `entries` (exists): each confirmed $2-SOL purchase (tx_hash unique) → grants 1 GOAL + 100 coins. Add `goal_granted`, `coins_granted`.
- `goal_tickets`: ledger — wallet_address, source ('purchase'|'coins'), ref (entry id / conversion id), created_at. Count = raffle weight.
- `bets`: id, wallet_address, match_id, outcome, stake_coins, odds_at_bet, status ('pending'|'won'|'lost'|'void'), payout_coins, created_at, settled_at. unique(wallet, match_id) — one bet per match (or allow multiple? default: one open bet per match per wallet).
- `coin_ledger` (audit): wallet, delta, reason ('entry_grant'|'bet_stake'|'bet_win'|'ticket_conversion'), ref, created_at.
- `matches` (exists): fixtures + odds + (later) results.

## UI (sportsbook, Sol Striker-branded)
- **No left sidebar** (football only). Center = matches grouped by date with **Win–Draw–Win** odds + market count; click → **bet slip** (stake coins). Right (or below) = **World Cup group tables** (A–L: P/W/D/L/GD/Pts).
- **Bet slip**: pending coin bets + stake input + potential payout.
- **Profile dashboard**: pfp/name/tag, coin balance, GOAL ticket count + current raffle odds, bet history (won/lost/pending), convert-coins-to-tickets action, buy-more-entries.
- **Landing**: Sol Striker intro + how-it-works + "Connect & Enter ($2)".
- Branding = existing assets (jerseys, Barlow/Condensed, accent #EC0000, dark surfaces).

## Data sources
- **the-odds-api** `soccer_fifa_world_cup`: h2h + totals odds (already wired) + `/scores` for settlement. Free 500/mo dev; ~$30/mo at launch.
- Settlement (results → settle bets → award/deduct coins) via cron (M7), testable now by manual admin-settle.

## Tunable dials
| Dial | Value |
|---|---|
| Entry | $2-worth SOL → 1 GOAL + 100 coins |
| Purchased GOAL cap | 20 / account |
| Min coin bet | 10 |
| Coins → ticket | 1,000 coins = 1 ticket (uncapped) |
| Seed | 0 seeded SOL |
| Entries close | first semi-final kickoff |

## What changes vs the current build
- **Replaces** free W/D/L predictions (M3) with **coin-staked bets** (stake→win/lose coins).
- **Keeps** M4 entry (native SOL) but entry now also grants 100 coins + 1 GOAL + creates a profile row.
- **Adds:** profiles (pfp/name/tag + storage), striker_points economy + ledger, bets engine + settlement, coins→tickets conversion, GOAL ticket ledger, landing page, sportsbook UI, profile dashboard, group tables.
