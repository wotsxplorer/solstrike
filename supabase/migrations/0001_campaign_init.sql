-- Sol Striker campaign — M2 schema (matches + predictions)
-- Applied to Supabase project jszuoiymdkdengpioatj via the Management API.

-- ── matches: canonical fixture cache (schedule + live odds + results) ──
create table if not exists public.matches (
  id                text primary key,            -- our stable match id (e.g. 'wc26-A1' or odds-api event id)
  odds_api_event_id text unique,                 -- the-odds-api event id (for odds/scores joins)
  home_code         text not null,               -- 3-letter code (jersey lookup)
  home_name         text not null,
  home_flag         text,                         -- ISO alpha-2 for flagcdn
  away_code         text not null,
  away_name         text not null,
  away_flag         text,
  kickoff_utc       timestamptz not null,
  group_round       text not null default 'Group',
  status            text not null default 'upcoming',  -- upcoming | live | completed
  home_goals        int,
  away_goals        int,
  odds              jsonb,                         -- { h2h:{home,draw,away}, totals:{line,over,under} }
  odds_updated_at   timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists idx_matches_kickoff on public.matches(kickoff_utc);
create index if not exists idx_matches_status  on public.matches(status);

-- ── predictions: a wallet's pick on a match for a given market ──
-- markets: 'winner' (W/D/L) | 'over_under' | 'btts' | 'correct_score'
create table if not exists public.predictions (
  id             uuid primary key default gen_random_uuid(),
  wallet_address text not null,                   -- lowercased
  match_id       text not null references public.matches(id) on delete cascade,
  market         text not null,
  pick           jsonb not null,                  -- {outcome:'home'} | {ou:'over'} | {btts:true} | {score:'2-1'}
  odds_at_lock   numeric,                          -- odds snapshot at kickoff (null until locked); drives points
  points_awarded int  not null default 0,         -- 0 until settled
  is_holder      boolean not null default false,   -- 1.5x points flag at award time
  locked_at      timestamptz,                      -- kickoff = lock
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (wallet_address, match_id, market)        -- one pick per wallet per match per market (immutable)
);
create index if not exists idx_predictions_wallet on public.predictions(wallet_address);
create index if not exists idx_predictions_match  on public.predictions(match_id);

-- ── RLS ──
-- matches: public read (anyone can see fixtures/odds). Writes happen server-side via service_role (bypasses RLS).
-- predictions: no public policies yet — all access is server-side via service_role.
--   M3 (SIWE auth) will add wallet-scoped policies.
alter table public.matches     enable row level security;
alter table public.predictions enable row level security;

drop policy if exists "matches_public_read" on public.matches;
create policy "matches_public_read" on public.matches for select using (true);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists trg_matches_updated   on public.matches;
create trigger trg_matches_updated   before update on public.matches     for each row execute function public.set_updated_at();
drop trigger if exists trg_predictions_updated on public.predictions;
create trigger trg_predictions_updated before update on public.predictions for each row execute function public.set_updated_at();
