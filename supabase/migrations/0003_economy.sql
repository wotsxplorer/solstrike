-- Sol Striker campaign — v2 STEP 1: economy schema + profiles
-- Adds the in-app coin economy + raffle/betting ledgers on top of the existing
-- matches/predictions/entries tables. Money flow stays SOL-only (entries/pot);
-- Striker points + GOAL tickets are gameplay (no cash value).
--
-- This migration adds, in order:
--   1. profiles        — one per wallet (lowercased PK), striker_points balance (source of truth)
--   2. entries (alter) — goal_granted / coins_granted audit columns
--   3. goal_tickets    — raffle ledger (1 row = 1 equal chance)
--   4. bets            — fixed-odds coin bets (one open bet per match per wallet)
--   5. coin_ledger     — append-only audit of every coin mutation
--   6. apply_coin_delta — the ONLY sanctioned way to mutate coins (atomic, race-safe)
--   7. avatars bucket  — public-read storage for profile pictures
--
-- Conventions: wallet addresses lowercased; RLS enabled with NO public policies
-- (all access via service_role, which bypasses RLS); reuse public.set_updated_at()
-- from 0001. Idempotent (Management API re-apply safe); no BEGIN/COMMIT.

-- ── 1. profiles: one per wallet; striker_points is the coin-balance source of truth ──
create table if not exists public.profiles (
  wallet_address text primary key,                  -- lowercased; one profile per wallet
  username       text,                              -- nullable until set
  tag            text,                              -- e.g. @handle, nullable
  pfp_url        text,                              -- nullable
  striker_points     bigint not null default 0,         -- in-app coin balance (source of truth)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint profiles_striker_points_nonneg check (striker_points >= 0)
);
-- case-insensitive uniqueness on username (only when set)
create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username))
  where username is not null;

alter table public.profiles enable row level security;
-- No public policies: all profile access is server-side via service_role.

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ── 2. entries: record what THIS entry granted (audit / idempotency) ──
alter table public.entries add column if not exists goal_granted  int not null default 0;
alter table public.entries add column if not exists coins_granted int not null default 0;

-- ── 3. goal_tickets: raffle ledger — each row = exactly one equal chance ──
create table if not exists public.goal_tickets (
  id             uuid primary key default gen_random_uuid(),
  wallet_address text not null,                     -- lowercased
  source         text not null check (source in ('purchase','coins')),
  ref            text,                              -- entry id (purchase) or conversion id (coins)
  created_at     timestamptz not null default now()
);
create index if not exists idx_goal_tickets_wallet on public.goal_tickets(wallet_address);

alter table public.goal_tickets enable row level security;
-- No public policies: ticket counts read via server endpoints (service_role bypasses RLS).

-- ── 4. bets: fixed-odds coin bets — one open bet per match per wallet ──
create table if not exists public.bets (
  id             uuid primary key default gen_random_uuid(),
  wallet_address text not null,                     -- lowercased
  match_id       text not null references public.matches(id) on delete cascade,
  outcome        text not null check (outcome in ('home','draw','away')),
  stake_coins    int  not null check (stake_coins > 0),   -- min-bet (dial=10) enforced in app, not DB
  odds_at_bet    numeric not null,                        -- decimal odds snapshot at placement
  status         text not null default 'pending' check (status in ('pending','won','lost','void')),
  payout_coins   int  not null default 0,                 -- coins credited on win (= round(stake*odds)); 0 otherwise
  created_at     timestamptz not null default now(),
  settled_at     timestamptz,
  unique (wallet_address, match_id)                        -- one bet per match per wallet
);
create index if not exists idx_bets_wallet on public.bets(wallet_address);
create index if not exists idx_bets_match  on public.bets(match_id);
create index if not exists idx_bets_status on public.bets(status);

alter table public.bets enable row level security;
-- No public policies: bet book read via server endpoints (service_role bypasses RLS).

-- ── 5. coin_ledger: append-only audit of every coin mutation ──
create table if not exists public.coin_ledger (
  id             uuid primary key default gen_random_uuid(),
  wallet_address text not null,                     -- lowercased
  delta          bigint not null,                  -- +grant/win, -stake/conversion
  reason         text not null check (reason in ('entry_grant','bet_stake','bet_win','ticket_conversion','adjust')),
  ref            text,                              -- entry/bet/conversion id
  balance_after  bigint,                            -- balance snapshot after applying delta
  created_at     timestamptz not null default now()
);
create index if not exists idx_coin_ledger_wallet on public.coin_ledger(wallet_address);

alter table public.coin_ledger enable row level security;
-- No public policies: ledger read via server endpoints (service_role bypasses RLS).

-- ── 6. apply_coin_delta: the ONLY sanctioned way to mutate coins ──
-- All later code MUST mutate striker_points through this function. It locks the
-- profile row (FOR UPDATE), applies the delta, rejects negative balances, and
-- writes the matching coin_ledger row in the SAME transaction — so the balance
-- and the audit ledger can never drift apart. Atomic + race-safe.
create or replace function public.apply_coin_delta(
  p_wallet text,
  p_delta  bigint,
  p_reason text,
  p_ref    text
) returns bigint
  language plpgsql
  set search_path = public, pg_temp
as $$
declare
  current_balance bigint;
  new_balance     bigint;
begin
  select striker_points into current_balance
    from public.profiles
    where wallet_address = p_wallet
    for update;

  if not found then
    raise exception 'profile not found: %', p_wallet;
  end if;

  new_balance := current_balance + p_delta;
  if new_balance < 0 then
    raise exception 'insufficient coins';
  end if;

  update public.profiles
    set striker_points = new_balance,
        updated_at = now()
    where wallet_address = p_wallet;

  insert into public.coin_ledger (wallet_address, delta, reason, ref, balance_after)
    values (p_wallet, p_delta, p_reason, p_ref, new_balance);

  return new_balance;
end; $$;

-- ── 7. avatars bucket: public-read storage for profile pictures ──
-- Uploads happen server-side via service_role; public read only. No storage RLS policies.
insert into storage.buckets (id, name, public)
  values ('avatars', 'avatars', true)
  on conflict (id) do nothing;
