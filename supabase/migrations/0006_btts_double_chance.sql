-- 0006: add Both Teams To Score (btts) and Double Chance (double_chance) markets.
-- Extends the market/outcome CHECKs and teaches settle_match to resolve them.

alter table public.bets drop constraint if exists bets_market_check;
alter table public.bets add  constraint bets_market_check
  check (market in ('winner','totals','btts','double_chance'));

alter table public.bets drop constraint if exists bets_outcome_check;
alter table public.bets add  constraint bets_outcome_check
  check (outcome in (
    'home','draw','away',          -- winner
    'over','under',                -- totals
    'yes','no',                    -- btts
    'home_draw','home_away','draw_away'  -- double_chance
  ));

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
  v_total  int := p_home + p_away;
  v_both   boolean := (p_home > 0 and p_away > 0);  -- BTTS
  v_bet    record;
  v_payout int;
  v_win    boolean;
  v_push   boolean;
  v_won    int := 0;
  v_lost   int := 0;
  v_void   int := 0;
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
    select id, wallet_address, market, outcome, line, stake_coins, odds_at_bet
      from public.bets
      where match_id = p_match_id and status = 'pending'
      for update
  loop
    v_win  := false;
    v_push := false;

    if v_bet.market = 'totals' then
      if v_bet.line is not null and v_total = v_bet.line then
        v_push := true;
      elsif v_bet.outcome = 'over' then
        v_win := (v_total > coalesce(v_bet.line, 2.5));
      elsif v_bet.outcome = 'under' then
        v_win := (v_total < coalesce(v_bet.line, 2.5));
      end if;
    elsif v_bet.market = 'btts' then
      if v_bet.outcome = 'yes' then v_win := v_both;
      elsif v_bet.outcome = 'no' then v_win := not v_both;
      end if;
    elsif v_bet.market = 'double_chance' then
      if v_bet.outcome = 'home_draw' then v_win := v_result in ('home','draw');
      elsif v_bet.outcome = 'home_away' then v_win := v_result in ('home','away');
      elsif v_bet.outcome = 'draw_away' then v_win := v_result in ('draw','away');
      end if;
    else
      v_win := (v_bet.outcome = v_result);  -- 'winner'
    end if;

    if v_push then
      perform public.apply_coin_delta(v_bet.wallet_address, v_bet.stake_coins::bigint, 'adjust', v_bet.id::text);
      update public.bets set status = 'void', settled_at = now() where id = v_bet.id;
      v_void := v_void + 1;
    elsif v_win then
      v_payout := round(v_bet.stake_coins * v_bet.odds_at_bet);
      perform public.apply_coin_delta(v_bet.wallet_address, v_payout::bigint, 'bet_win', v_bet.id::text);
      update public.bets set status = 'won', payout_coins = v_payout, settled_at = now() where id = v_bet.id;
      v_won := v_won + 1;
    else
      update public.bets set status = 'lost', settled_at = now() where id = v_bet.id;
      v_lost := v_lost + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'match_id', p_match_id,
    'result',   v_result,
    'total',    v_total,
    'btts',     v_both,
    'won',      v_won,
    'lost',     v_lost,
    'void',     v_void,
    'settled',  v_won + v_lost + v_void
  );
end; $$;
