# SolStrike / Sol Striker

Public source handoff for the Sol Striker web app and AI Studio 3D redesign workflow.

## Purpose

This repo contains the current Sol Striker Next.js app, Solana/Anchor program source, tests, docs, and frontend assets so AI Studio/Gemini or other tools can inspect and propose a frontend redesign.

## AI Studio rules

Before making AI-assisted changes, read:

- [`AI_STUDIO_RULES.md`](./AI_STUDIO_RULES.md)

Key constraints:

- Do **not** remove referral/invite flows.
- Do **not** edit wallet/auth/API/backend logic unless explicitly requested.
- Do **not** commit `.env`, wallet keypairs, private keys, service role keys, or generated test wallets.
- Focus redesign work on frontend pages/components/styles/assets.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Dev server defaults to port `3002`.

```bash
npm run build
npm test
```

## Safety

This repo intentionally excludes local runtime data, build artifacts, `.env.local`, wallet/keypair files, and generated test wallets via `.gitignore`.

Real funded wallets/private keys must stay outside git.
