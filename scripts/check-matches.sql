-- Snapshot of the matches table for testability (are there bettable fixtures now?)
select
  count(*)                                                              as total,
  count(*) filter (where odds ? 'h2h')                                 as with_h2h_odds,
  count(*) filter (where kickoff_utc > now())                          as future_kickoff,
  count(*) filter (where kickoff_utc > now() and odds ? 'h2h')         as bettable_now,
  min(kickoff_utc)                                                     as earliest_kickoff,
  max(kickoff_utc)                                                     as latest_kickoff
from public.matches;
