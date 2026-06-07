# AI Studio Rules for Sol Striker

These rules are mandatory for any AI-assisted redesign work.

## Hard constraints

- Do not remove, hide, or weaken referral/invite flows. Referral capture is launch-critical.
- Do not change wallet/auth/session/backend/API logic unless explicitly requested.
- Do not invent deployed contract addresses, private keys, wallet keypairs, env vars, or secrets.
- Do not commit `.env`, `.env.local`, wallet files, keypair files, private keys, or generated test wallets.
- Preserve existing routes and business flows unless a migration plan is approved.

## Frontend focus areas

Prefer changes in:

- `app/page.tsx`
- `app/world-cup/page.tsx`
- `app/prize/page.tsx`
- `app/profile/page.tsx`
- `components/**`
- global styles / design tokens
- `public/**` visual assets

## Avoid changing unless explicitly asked

- `app/api/**`
- auth/session verification logic
- wallet signing / wallet entry logic
- Solana/Anchor program files
- deployment/env configuration
- database/persistence logic

## Visual direction

- Premium degen football arena, not generic AI cyberpunk.
- Bold, cinematic, sporty, crypto-native.
- Use 3D/motion to sell football, prizes, tickets, and stadium energy.
- Lazy-load heavy 3D scenes.
- Provide reduced-motion and mobile fallbacks.
- Keep app flows fast and usable.

## Build expectations

Any AI-generated change should include:

1. Exact files changed.
2. Full code or patch-style diff.
3. New dependencies, if any.
4. Notes on wallet/referral/auth regression risk.
5. Mobile and reduced-motion behavior.
