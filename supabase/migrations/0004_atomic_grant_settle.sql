-- Sol Striker campaign — v2 STEP 1b: atomic, idempotent grant + settle
--
-- Fixes two double-credit windows found in review: in the TS helpers the coin
-- mutation and its idempotency marker were separate statements, so a crash
-- between them could let a retry re-grant / re-pay. A plpgsql function body is a
-- single transaction, so doing the whole grant (or whole settle) in one function
-- makes it atomic AND idempotent. Both reuse apply_coin_delta (0003) for the coin
-- move, so balance + coin_ledger stay consistent.
--
-- Idempotent to re-apply (create or replace). search_path pinned (linter hygiene).

-- ── grant_entry_rewards: all-or-nothing per-entry reward ──
-- Locks the entry row (serializes concurrent grants for the same entry), replays
-- the prior grant if coins were already granted, else mints purchased GOAL (up to
-- the cap), grants coins, and writes the idempotency marker — all in one tx.
create or replace function public.grant_entry_rewards(
  p_wallet   text,
  p_entry_id uuid,
  p_coins    int,
  p_goal_per int,
  p_goal_cap int
) returns jsonb
  language plpgsql
  set search_path = public, pg_temp
as $$
declare
  v_entry         record;
  v_purchased     int;
  v_goal_to_grant int;
begin
  -- Lock the entry row → concurrent calls for the same entry serialize here.
  select id, goal_granted, coins_granted
    into v_entry
    from public.entries
    where id = p_entry_id
    for update;

  if not found then
    raise exception 'entry not found: %', p_entry_id;
  end if;

  -- Profile must exist before any coin mutation (never resets an existing balance).
  insert into public.profiles (wallet_address)
    values (p_wallet)
    on conflict (wallet_address) do nothing;

  -- Idempotent: already granted → replay the recorded result.
  if v_entry.coins_granted > 0 then
    select count(*) into v_purchased
      from public.goal_tickets
      where wallet_address = p_wallet and source = 'purchase';
    return jsonb_build_object(
      'goal_granted',   v_entry.goal_granted,
      'coins_granted',  v_entry.coins_granted,
      'already_granted', true,
      'purchased_goal', v_purchased
    );
  end if;

  -- Purchased-GOAL cap gates purchased tickets only (coins are always granted).
  select count(*) into v_purchased
    from public.goal_tickets
    where wallet_address = p_wallet and source = 'purchase';

  v_goal_to_grant := case when v_purchased < p_goal_cap then p_goal_per else 0 end;

  -- Mint the purchased GOAL ticket(s): one row = one raffle chance.
  if v_goal_to_grant > 0 then
    insert into public.goal_tickets (wallet_address, source, ref)
      select p_wallet, 'purchase', p_entry_id::text
      from generate_series(1, v_goal_to_grant);
  end if;

  -- Grant coins through the sanctioned mutation (same transaction → atomic).
  perform public.apply_coin_delta(p_wallet, p_coins::bigint, 'entry_grant', p_entry_id::text);

  -- Idempotency marker, committed atomically with the grant above.
  update public.entries
    set goal_granted = v_goal_to_grant,
        coins_granted = p_coins
    where id = p_entry_id;

  return jsonb_build_object(
    'goal_granted',   v_goal_to_grant,
    'coins_granted',  p_coins,
    'already_granted', false,
    'purchased_goal', v_purchased + v_goal_to_grant
  );
end; $$;

-- ── settle_match: record the score and resolve every PENDING bet, atomically ──
-- Only touches status='pending' bets (settled ones are skipped), and the payout +
-- status flip happen in the same tx, so a re-run can never double-pay.
create or replace function public.settle_match(
  p_match_id text,
  p_home     int,
  p_away     int
) returns jsonb
  language plpgsql
  set search_path = public, pg_temp
as $$
declare
  v_result text;
  v_bet    record;
  v_payout int;
  v_won    int := 0;
  v_lost   int := 0;
begin
  v_result := case
    when p_home > p_away then 'home'
    when p_away > p_home then 'away'
    else 'draw'
  end;

  update public.matches
    set status = 'completed', home_goals = p_home, away_goals = p_away
    where id = p_match_id;

  for v_bet in
    select id, wallet_address, outcome, stake_coins, odds_at_bet
      from public.bets
      where match_id = p_match_id and status = 'pending'
      for update
  loop
    if v_bet.outcome = v_result then
      v_payout := round(v_bet.stake_coins * v_bet.odds_at_bet);
      perform public.apply_coin_delta(v_bet.wallet_address, v_payout::bigint, 'bet_win', v_bet.id::text);
      update public.bets
        set status = 'won', payout_coins = v_payout, settled_at = now()
        where id = v_bet.id;
      v_won := v_won + 1;
    else
      update public.bets
        set status = 'lost', settled_at = now()
        where id = v_bet.id;
      v_lost := v_lost + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'match_id', p_match_id,
    'result',   v_result,
    'won',      v_won,
    'lost',     v_lost,
    'settled',  v_won + v_lost
  );
end; $$;
