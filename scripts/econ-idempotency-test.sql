-- Idempotency proof for the atomic grant/settle functions (0004).
-- Calls each function TWICE and asserts the ledger credited exactly once.
-- Uses a throwaway test wallet/match/entry/bet; econ-idempotency-cleanup.sql removes them.

-- setup: throwaway match + entry (profile is created by grant_entry_rewards itself)
insert into public.matches (id, home_code, home_name, away_code, away_name, kickoff_utc, group_round, status)
  values ('test-econ-match', 'AAA', 'Alpha', 'BBB', 'Beta', now() - interval '1 day', 'Group Z', 'upcoming')
  on conflict (id) do nothing;

insert into public.entries (id, wallet_address, tx_hash, chain_id, usd_cents, sol_value_wei, status)
  values ('11111111-1111-1111-1111-111111111111', '0xtestwallet_econ', 'test-tx-econ', 84532, 200, '1000', 'confirmed')
  on conflict (id) do nothing;

-- exercise grant TWICE (must not double-credit)
select public.grant_entry_rewards('0xtestwallet_econ', '11111111-1111-1111-1111-111111111111', 100, 1, 20);
select public.grant_entry_rewards('0xtestwallet_econ', '11111111-1111-1111-1111-111111111111', 100, 1, 20);

-- a winning bet (inserted directly; manual test bypasses placeBet's stake escrow)
insert into public.bets (id, wallet_address, match_id, outcome, stake_coins, odds_at_bet)
  values ('22222222-2222-2222-2222-222222222222', '0xtestwallet_econ', 'test-econ-match', 'home', 50, 2.0)
  on conflict (id) do nothing;

-- exercise settle TWICE (must not double-pay)
select public.settle_match('test-econ-match', 2, 0);
select public.settle_match('test-econ-match', 2, 0);

-- assertions (expected): entry_grants=1, goal=1, bet_wins=1, bet_status='won', payout=100, coins=200
select
  (select count(*) from public.coin_ledger where wallet_address='0xtestwallet_econ' and reason='entry_grant') as entry_grants_expect_1,
  (select count(*) from public.goal_tickets where wallet_address='0xtestwallet_econ') as goal_expect_1,
  (select count(*) from public.coin_ledger where wallet_address='0xtestwallet_econ' and reason='bet_win') as bet_wins_expect_1,
  (select status from public.bets where id='22222222-2222-2222-2222-222222222222') as bet_status_expect_won,
  (select payout_coins from public.bets where id='22222222-2222-2222-2222-222222222222') as payout_expect_100,
  (select striker_points from public.profiles where wallet_address='0xtestwallet_econ') as coins_expect_200;
