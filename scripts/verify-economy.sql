-- Verify the v2 economy schema applied (run via scripts/apply-sql.mjs).
select
  (select count(*) from information_schema.tables
     where table_schema='public'
       and table_name in ('profiles','goal_tickets','bets','coin_ledger')) as new_tables_present,
  (select count(*) from information_schema.columns
     where table_schema='public' and table_name='entries'
       and column_name in ('goal_granted','coins_granted')) as entries_grant_cols,
  (select count(*) from pg_proc where proname='apply_coin_delta') as has_rpc,
  (select count(*) from storage.buckets where id='avatars') as has_avatars_bucket;
