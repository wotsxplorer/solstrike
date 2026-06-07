-- Remove all rows created by econ-idempotency-test.sql.
delete from public.bets         where wallet_address = '0xtestwallet_econ';
delete from public.goal_tickets where wallet_address = '0xtestwallet_econ';
delete from public.coin_ledger  where wallet_address = '0xtestwallet_econ';
delete from public.entries      where wallet_address = '0xtestwallet_econ';
delete from public.profiles     where wallet_address = '0xtestwallet_econ';
delete from public.matches      where id = 'test-econ-match';
select 'cleanup done' as status;
