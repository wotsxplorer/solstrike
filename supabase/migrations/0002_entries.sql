-- Sol Striker campaign — M4 schema (paid entries ledger)
-- Each confirmed entry = $2-worth of NATIVE SOL sent to the treasury = one ticket.
-- Pot = seed + Σ sol_value_wei (SOL in, SOL pot, SOL out — no USDC).

create table if not exists public.entries (
  id             uuid primary key default gen_random_uuid(),
  wallet_address text not null,                    -- lowercased payer (= session wallet)
  tx_hash        text unique not null,             -- on-chain SOL transfer tx (idempotency key)
  chain_id       int  not null,                    -- 84532 testnet / 8453 mainnet
  usd_cents      int  not null,                    -- USD target (200 = $2)
  ticket_count   int  not null default 1,          -- 1 per entry
  sol_value_wei  text not null,                    -- actual SOL sent (wei, decimal string) = pot contribution
  sol_price_usd  numeric,                           -- SOL/USD used at entry (audit)
  status         text not null default 'confirmed',-- confirmed (inserted only after on-chain verify) | failed
  created_at     timestamptz not null default now()
);
create index if not exists idx_entries_wallet on public.entries(wallet_address);
create index if not exists idx_entries_status on public.entries(status);

alter table public.entries enable row level security;
-- No public policies: pot/entry reads go through server endpoints (service_role bypasses RLS).
