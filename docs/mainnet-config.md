# Sol Striker mainnet config package

Status: template/docs only. Do not paste real mainnet wallets, private keys, service-role secrets, or RPC credentials into this file. Groot performs final mainnet deploy/spend/sign/GitHub push manually.

## Files

- `.env.example` — devnet/default preview template.
- `.env.mainnet.example` — mainnet-beta template with placeholders only.
- `docs/mainnet-config.md` — this devnet -> mainnet diff and operational checklist.

## Config-only flip

The app is now configured so the browser/server code reads the network, program id, active tournament, payment accounts, session secret, and DB from env. Mainnet should require changing env/deployment settings, not app source code.

Important guards:

- `lib/sol-striker-client.ts` still keeps the current devnet program id as a safe default for devnet previews, but if `NEXT_PUBLIC_SOLANA_CLUSTER=mainnet-beta` and `NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID` is missing, it throws instead of silently using the devnet program id.
- `lib/chain.ts` allows devnet defaults for preview, but if `NEXT_PUBLIC_SOLANA_CLUSTER=mainnet-beta`, it requires `NEXT_PUBLIC_SOLANA_CHAIN_ID` and `SOLANA_RPC_URL` instead of falling back to devnet.

## Devnet -> mainnet diff

### Network

Devnet:

```env
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
NEXT_PUBLIC_SOLANA_CHAIN_ID=103
SOLANA_RPC_URL=https://api.devnet.solana.com
```

Mainnet:

```env
NEXT_PUBLIC_SOLANA_CLUSTER=mainnet-beta
NEXT_PUBLIC_SOLANA_CHAIN_ID=101
SOLANA_RPC_URL=https://YOUR_MAINNET_RPC_PROVIDER_ENDPOINT
```

Notes:

- Use a paid/reliable mainnet RPC. Public RPC is not launch-grade.
- Quote/payment verification uses `SOLANA_RPC_URL` server-side.
- Client displays `cluster`/`chainId` from env-backed quote data.

### Program id

Devnet:

```env
NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID=BxT3QqC5KFRPCYdb82j7fKF26SMhYKmviK2tBw2aaDET
```

Mainnet:

```env
NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID=REPLACE_WITH_MAINNET_PROGRAM_ID
```

Notes:

- This is the Anchor program id used for all PDA derivation and instructions.
- The Rust program currently has a compiled `declare_id!`; the deployed mainnet program must match the client env.
- Do not use the devnet id on mainnet.

### Active tournament PDA

Devnet/preview:

```env
NEXT_PUBLIC_SOL_STRIKER_TOURNAMENT=REPLACE_WITH_ACTIVE_DEVNET_TOURNAMENT_PDA
```

Mainnet:

```env
NEXT_PUBLIC_SOL_STRIKER_TOURNAMENT=REPLACE_WITH_MAINNET_TOURNAMENT_PDA
```

Notes:

- Tournament PDA seed is `["tournament", authority, final_match_ends_at_i64_le]` under the configured program id.
- A new mainnet tournament PDA must be created after mainnet program deployment.
- The web app should point to exactly one active tournament PDA for launch.

### Treasury / vault pubkeys

Devnet:

```env
TREASURY_PUBKEY=REPLACE_WITH_DEVNET_CLUB_TREASURY
PRIZE_VAULT_PUBKEY=REPLACE_WITH_DEVNET_PRIZE_VAULT
```

Mainnet:

```env
TREASURY_PUBKEY=REPLACE_WITH_MAINNET_CLUB_TREASURY_PUBKEY
PRIZE_VAULT_PUBKEY=REPLACE_WITH_MAINNET_PRIZE_OR_TROPHY_VAULT_PUBKEY
```

What changes:

- `TREASURY_PUBKEY`: Club-side recipient. On-chain Anchor buys enforce that the passed club treasury equals `tournament.club_treasury`.
- `PRIZE_VAULT_PUBKEY`: used by legacy parsed-transfer payment verification. Anchor ticket buys store Trophy Vault lamports in the tournament PDA account, not this standalone account.

Launch recommendation:

- Decide whether the legacy `/api/campaign/enter` parsed-transfer path remains enabled on mainnet. If Anchor tickets are the canonical mainnet flow, disable or gate the legacy transfer path to avoid two different payment models.

### Randomness / VRF authority

Devnet:

```env
RANDOMNESS_PROVIDER_PUBKEY=DEVNET_AUTHORITY_OR_TEST_PROVIDER
```

Mainnet:

```env
RANDOMNESS_PROVIDER_PUBKEY=REPLACE_WITH_MAINNET_VRF_OR_ENTROPY_AUTHORITY
```

What changes:

- The `create_tournament` instruction stores this pubkey.
- `settle_golden_boot` only checks that the signer equals `tournament.randomness_provider`.
- Mainnet must use an audited VRF/Entropy callback authority or adapter PDA, not a discretionary hot admin wallet.

### Database / persistence

Devnet/preview can work with local JSON fallback:

```env
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SOL_STRIKER_LOCAL_STORE_PATH=.sol-striker-data/campaign-state.json
SOL_STRIKER_REFERRAL_STORE_PATH=.sol-striker-data/referrals.json
SOL_STRIKER_WORLD_CUP_STORE_PATH=.sol-striker-data/world-cup-predictions.json
```

Mainnet must use Supabase/Postgres:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_MAINNET_SUPABASE_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=REPLACE_WITH_MAINNET_SUPABASE_SERVICE_ROLE_KEY
```

What changes:

- Local JSON fallback is acceptable for preview/devnet only.
- Mainnet referral attribution/reward ledgers, entries, profiles, and world-cup predictions should persist in Supabase/Postgres.
- Run migrations including `supabase/migrations/0005_referrals.sql` before mainnet launch.

### Session/auth

Devnet currently supports:

```env
SESSION_SECRET=...
# or legacy
JWT_SECRET=...
```

Mainnet:

```env
SESSION_SECRET=REPLACE_WITH_LONG_RANDOM_SECRET_32_BYTES_OR_MORE
JWT_SECRET=
```

What changes:

- `SESSION_SECRET` is preferred.
- `JWT_SECRET` remains a compatibility fallback only.
- Do not rotate the secret during an active launch unless invalidating every existing session is acceptable.

### Economics

Current fixed economics:

```env
ENTRY_SOL=0.1
ENTRY_LAMPORTS=100000000
TREASURY_BPS=1000
```

On-chain constants currently compile to:

- Entry: `100000000` lamports = `0.1 SOL`
- Trophy Vault: `90000000` lamports = `0.09 SOL`
- Club side: `10000000` lamports = `0.01 SOL`
- First Assist: `1000000` lamports = `0.001 SOL`
- Second Assist: `500000` lamports
- Third Assist: `250000` lamports
- Wallet cap: `100` tickets per wallet

Important:

- These Anchor values are compile-time constants. Changing them is not config-only; it requires a program upgrade/redeploy.
- The env values must match the deployed program constants, otherwise API quote/verification and program behavior diverge.

## Mainnet checklist

1. Deploy/audit mainnet Anchor program; confirm `declare_id!`/deployed program id.
2. Create mainnet tournament with final close timestamp, Club Treasury, and VRF/Entropy authority.
3. Set env from `.env.mainnet.example` in hosting provider.
4. Run Supabase migrations in mainnet project.
5. Disable or explicitly bless local JSON fallback in production — recommended: no fallback for launch-critical ledgers.
6. Run read-only quote/API smoke against mainnet config.
7. Groot manually performs any mainnet signing/spend/deploy/GitHub push.

## Variables inventory

Required for mainnet web runtime:

- `NEXT_PUBLIC_SOLANA_CLUSTER`
- `NEXT_PUBLIC_SOLANA_CHAIN_ID`
- `SOLANA_RPC_URL`
- `NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID`
- `NEXT_PUBLIC_SOL_STRIKER_TOURNAMENT`
- `TREASURY_PUBKEY`
- `PRIZE_VAULT_PUBKEY`
- `ENTRIES_CLOSE_AT`
- `SESSION_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional/runtime-specific:

- `JWT_SECRET` legacy fallback only
- `NEXT_PUBLIC_SECOND_ASSIST_PUBKEY`
- `NEXT_PUBLIC_THIRD_ASSIST_PUBKEY`
- `ENTRY_SOL`
- `ENTRY_LAMPORTS`
- `TREASURY_BPS`
- `ENTRY_GOAL_GRANT`
- `ENTRY_POINTS_GRANT`
- `PURCHASED_GOAL_CAP`
- `MIN_POINT_BET`
- `POINTS_PER_TICKET`
- `SOL_STRIKER_LOCAL_STORE_PATH` preview fallback only
- `SOL_STRIKER_REFERRAL_STORE_PATH` preview fallback only
- `SOL_STRIKER_WORLD_CUP_STORE_PATH` preview fallback only

Ops/scripts only:

- `SOL_STRIKER_PAYER`
- `FINAL_MATCH_ENDS_AT`
- `RANDOMNESS_PROVIDER_PUBKEY`
- `SOL_STRIKER_CAP_STRIKER`
- `SOL_STRIKER_CAP_TARGET`
