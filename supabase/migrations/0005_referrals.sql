-- Sol Striker referral system: Scout codes, immutable attribution, paid assist ledger.
-- Dev preview can use local JSON fallback; production should migrate these tables.

create table if not exists public.referral_profiles (
  wallet_address text primary key,
  code text not null unique,
  created_at timestamptz not null default now(),
  constraint referral_profiles_code_format check (code ~ '^[A-Z0-9]{4,16}$')
);

create table if not exists public.referral_attributions (
  wallet_address text primary key,
  referrer_wallet text not null,
  code text not null references public.referral_profiles(code),
  created_at timestamptz not null default now(),
  constraint referral_no_self check (lower(wallet_address) <> lower(referrer_wallet))
);

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  buyer_wallet text not null,
  referrer_wallet text not null,
  code text not null,
  tx_hash text not null unique,
  lamports text not null,
  status text not null default 'paid' check (status in ('paid')),
  created_at timestamptz not null default now()
);

create index if not exists idx_referral_rewards_referrer on public.referral_rewards(lower(referrer_wallet));
create index if not exists idx_referral_attributions_referrer on public.referral_attributions(lower(referrer_wallet));

alter table public.referral_profiles enable row level security;
alter table public.referral_attributions enable row level security;
alter table public.referral_rewards enable row level security;
-- No public policies: all reads/writes go through server endpoints using service_role.
