-- 0005: multi-market betting (adds Over/Under alongside Win-Draw-Win).
--
-- A bet now belongs to a `market` ('winner' | 'totals'); `line` stores the
-- Over/Under goal line (e.g. 2.5) so settlement is exact even if the feed line
-- shifts later. One bet per (wallet, match, MARKET) — you can back a result AND
-- an over/under on the same match, but not two of the same market.

alter table public.bets add column if not exists market text not null default 'winner';
alter table public.bets add column if not exists line   numeric;

-- Allow the totals selections in addition to the 1X2 ones.
alter table public.bets drop constraint if exists bets_outcome_check;
alter table public.bets add  constraint bets_outcome_check
  check (outcome in ('home','draw','away','over','under'));

-- Constrain market values.
alter table public.bets drop constraint if exists bets_market_check;
alter table public.bets add  constraint bets_market_check
  check (market in ('winner','totals'));

-- Uniqueness moves from (wallet, match) -> (wallet, match, market).
alter table public.bets drop constraint if exists bets_wallet_address_match_id_key;
alter table public.bets drop constraint if exists bets_wallet_match_market_key;
alter table public.bets add  constraint bets_wallet_match_market_key
  unique (wallet_address, match_id, market);

-- ── settle_match: market-aware resolution. Records the score and resolves every
-- PENDING bet atomically. Idempotent (only touches status='pending'); re-runs
-- can never double-pay. Accounting model (escrow): stake was deducted at
-- placement, so WIN credits stake*odds ('bet_win'), LOSE is a no-op, and a push
-- (exact line) refunds the stake ('adjust', status='void').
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
        v_push := true;                                   -- exact line -> refund
      elsif v_bet.outcome = 'over' then
        v_win := (v_total > coalesce(v_bet.line, 2.5));
      elsif v_bet.outcome = 'under' then
        v_win := (v_total < coalesce(v_bet.line, 2.5));
      end if;
    else
      v_win := (v_bet.outcome = v_result);               -- 'winner' market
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
    'won',      v_won,
    'lost',     v_lost,
    'void',     v_void,
    'settled',  v_won + v_lost + v_void
  );
end; $$;
