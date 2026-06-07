# World Cup coin-betting board (surface agent)

## Files I own
- [ ] app/world-cup/page.tsx (replace free-prediction UI)
- [ ] app/world-cup/components/team-assets.ts (name -> code/flag/jersey helper, pure)
- [ ] app/world-cup/components/OddsButtons.tsx
- [ ] app/world-cup/components/MatchRow.tsx
- [ ] app/world-cup/components/BetSlip.tsx
- [ ] app/world-cup/components/BettingBoard.tsx

## Plan
- [ ] team-assets: build name->{code,flagCode} from TEAMS registry (data.ts); jerseyUrl(name), flagUrl(name)
- [ ] OddsButtons: 3 decimal-odds buttons (Win/Draw/Win), selected + locked + already-bet states
- [ ] MatchRow: teams w/ jersey+flag, kickoff, groupRound, OddsButtons; lock AT kickoff -> LIVE/Locked; existing-bet badge
- [ ] BetSlip: pick, odds, coin stake input (min 10 int), payout = round(stake*odds) "to win", Place bet
      - wallet gate: if getConnectedWallet() null -> connectAndSignIn() first
      - placeBet -> success toast, clear slip, global mutate(profile)+mutate(bets)
      - error -> inline (not enough coins / betting closed / already bet)
- [ ] BettingBoard: group by DATE (newest upcoming first), selection state, sticky right slip desktop / bottom sheet mobile
- [ ] page.tsx: Hero + BettingBoard + <GroupTables/> (imported, self-fetching)

## Notes / decisions
- MatchLite has FLAT string team names (not codes) -> resolve via TEAMS registry.
- Lock AT kickoff per brief (Date.now() >= kickoff), not the 5-min-before predictions lock.
- Use real tokens (accent #EC0000, font-condensed) + explicit hex; NO phantom classes.
- Icons need inline width/height (global img{width:100%} override).
- GroupTables.tsx owned by another agent; import + render only.

## Review
DONE. All 6 files written. Full-project `tsc --noEmit` EXIT=0 (GroupTables landed too).
- Lock = Date.now() >= kickoff (AT kickoff, per brief) -> LIVE·LOCKED / FINAL badge, odds disabled.
- Existing bet (useBets) -> row shows pick+stake+odds badge, no re-bet.
- BetSlip: wallet gate (getConnectedWallet -> connectAndSignIn), placeBet, inline error,
  success toast + clear + global mutate(profile)+mutate(bets)+local mutateBets.
- Sticky right slip on lg; fixed bottom sheet on mobile. No left sidebar.
- Real tokens only (accent #EC0000, font-condensed/font-black, explicit hex). No phantom classes.
- Icons use inline width/height (global img{width:100%} override).
