# M6 — On-Chain Provably-Fair Raffle (Chainlink VRF on Base) — **Design B: zero-custody contract**

**Date:** 2026-06-05
**Status:** Approved design (Design B) → ready for implementation plan
**Supersedes:** the original M6 "commit-reveal raffle" idea in `docs/RESUME.md`.

> **Design B decision (2026-06-05):** The raffle contract holds **NO funds**. It is a **ticket registry + VRF draw** only. The prize pot stays in the campaign **treasury** (EOA today, multisig at mainnet) and the treasury pays the on-chain-selected winner. Rationale: a custom contract custodying the whole pot is the single biggest risk (a bug = drained funds, and there's no audit budget). A contract that holds nothing **cannot be drained** — the worst a bug can do is select a wrong winner, which is detectable and bounded. We keep the marketable headline (provably-fair on-chain VRF draw) and drop the catastrophic risk.

---

## 1. Goal

Build a **provably-fair, on-chain raffle draw**: a small Solidity contract on Base records every raffle ticket and draws the winner with **Chainlink VRF v2.5**. The winner is **publicly verifiable on BaseScan**. The **treasury pays** that winner.

The in-app **coin economy and betting stay 100% off-chain** in Supabase, unchanged. The **prize pot stays in the treasury**, never in the contract.

### Marketing claim this supports (and the honest boundary)
- ✅ TRUE: "Winner selected by provably-fair Chainlink VRF, fully verifiable on-chain — check it yourself on BaseScan."
- ✅ TRUE: "Prize paid from our treasury to the on-chain-selected winner (payout tx public)."
- ⚠️ DO NOT claim: "trustless automatic payout" (treasury pays — operator-executed) or that the **ticket list** is trustless (it is **operator-built**, but public + immutable + timestamped on-chain). The **draw/randomness** is the trustless part.

---

## 2. Ticket model (decided)

- **1 ticket = 1 equal chance** (flat raffle), matching existing `goal_tickets` semantics.
- **1 ticket per $2-worth of SOL.** The $2→ticket math lives **off-chain** in the server (it already converts $2 → SOL via `lib/sol-price.ts` / `/api/campaign/quote`). The contract just stores the resulting ticket count — it never sees SOL, so it needs no price logic.
- **Two ticket sources, one on-chain array — both registered the same way:**
  1. **SOL purchase** → user pays the treasury (existing M4 flow). Server verifies payment, computes `count = floor(usd_value / 2)`, registers the ticket(s) on-chain.
  2. **Coin→ticket conversion** → server deducts coins (existing `/api/campaign/convert`), registers the ticket(s) on-chain.
- **Purchased-GOAL cap = 20 per wallet** is enforced **off-chain at registration time** (the server won't register purchase tickets beyond the cap). Converted tickets are **uncapped**. (On-chain cap is unnecessary because the ticket list is operator-built anyway.)

---

## 3. Contract: `SolStrikerRaffleRegistry` (holds no funds)

Foundry project. Solidity ^0.8.x. Inherits Chainlink `VRFConsumerBaseV2Plus` + OpenZeppelin `Ownable`. **No `payable`, no balance, no withdraw, no pot.**

### State
- `address[] entries` — one slot per ticket; `entries[i]` = ticket holder. Winner = `entries[rand % entries.length]`.
- `mapping(bytes32 => bool) processedRefs` — idempotency: each registration carries a `ref` (entry txHash or conversionId); a ref can be registered once.
- `uint64 closeTime` — draw cannot happen before this (set to after the World Cup final).
- `address operator` — the key allowed to register tickets + trigger the draw. **Separate from the treasury key.** (Uses `Ownable`’s owner, or a distinct `operator` role.)
- `enum Phase { Open, Drawing, Drawn }`, `address winner`, `uint256 randomWord`, `uint256 vrfRequestId`.
- VRF config: coordinator, `subscriptionId`, `keyHash`, `callbackGasLimit`, `requestConfirmations`, `numWords = 1`.

### Functions
| Function | Access | Behavior |
|---|---|---|
| `registerTickets(address wallet, uint256 count, bytes32 ref)` | `onlyOperator`, phase=Open | `require(!processedRefs[ref])`; mark processed; append `count` slots for `wallet`; emit `TicketsRegistered(wallet, count, ref)`. |
| `registerBatch(address[] wallets, uint256[] counts, bytes32[] refs)` | `onlyOperator`, phase=Open | Gas-efficient multi-register; same idempotency per `ref`. |
| `drawWinner()` | `onlyOperator`, phase=Open, `now ≥ closeTime`, `entries.length > 0` | phase=Drawing; request 1 random word from VRF; store `vrfRequestId`. Reverts if already drawing/drawn or zero entries. |
| `fulfillRandomWords(reqId, words)` | VRF coordinator only | require phase=Drawing & reqId matches; `winner = entries[words[0] % entries.length]`; `randomWord = words[0]`; phase=Drawn; emit `WinnerDrawn(winner, words[0])`. **No fund transfer.** |
| `setCloseTime` / `setOperator` / VRF param setters | `onlyOwner`, phase=Open | Frozen once phase=Drawing. |
| `totalTickets()` / `getEntry(i)` / view getters | public view | For `/prize` reads + public audit. |

### Why this is safe
- **No funds in the contract → nothing to steal.** No `payable`, no balance, no withdraw path.
- **Worst-case bug = wrong winner index**, which is publicly detectable (anyone can recompute `entries[randomWord % len]`) and bounded — not a fund loss.
- **Idempotent registration** (`processedRefs`) → operator retries can't double-register.
- **Single draw** enforced by the phase machine.
- **Operator key compromise** can only corrupt the raffle (register bogus tickets / trigger draw) — it **cannot move money** (the money isn't here). Far lower stakes than a custody key.
- Contract is **tiny** (an array + a VRF call) → high-confidence to test and `/codex challenge` / `security-review` without a paid audit.

### Optional upgrade (not in v1): user-redeemed vouchers
If you later want users to self-register (non-repudiation, less operator action), add EIP-712 vouchers signed by `operator` and a `redeem(voucher, sig)` the user submits. Same trust, more decentralized feel, but adds user gas + complexity. **Skipped for v1** — owner-side registration is simpler and equivalent in trust for a zero-custody contract.

---

## 4. Off-chain changes (Next.js / Supabase)

### 4.1 Entry flow — **UNCHANGED payment path** (this is the de-risk vs Design A)
- SOL entry still **pays the treasury** (existing M4 flow + `lib/sol-payment.ts` verification). **No change to how money moves.**
- **New:** after a verified entry, the server registers the purchased ticket(s) on-chain: `registerTickets(wallet, floor(usd/2), entryTxHash)` using the **operator key**.
- The Supabase `entries` table and the 100-coin grant stay exactly as today; `goal_tickets` (`source='purchase'`) remains a useful off-chain mirror, but the **on-chain `entries` array is the raffle's source of truth**.

### 4.2 Conversion flow (keeps coin→ticket)
- `/api/campaign/convert` deducts coins off-chain (unchanged) **and** registers the converted ticket(s) on-chain: `registerTickets(wallet, ticketCount, conversionId)` using the operator key.
- No user transaction, no voucher, no extra gas for the user.

### 4.3 New server util `lib/raffle-registry.ts` (server-only)
- A **write-capable** viem wallet client using `OPERATOR_PRIVATE_KEY` (new env, **separate from the treasury key**) to call `registerTickets` / `registerBatch` / `drawWinner`.
- This is the first signing/writing client in the app (today `lib/chain.ts` is read-only). Keep it server-only.
- Make registration **idempotent end-to-end**: store the on-chain `ref` + txHash in Supabase so a server retry doesn't re-submit (and the contract's `processedRefs` is the on-chain backstop).

### 4.4 `/prize` page reads
- Read `totalTickets()`, `closeTime`, `phase`, `winner` from the contract via `publicClient` (`lib/chain.ts`).
- Show: Open (countdown to `closeTime`) → Drawing (VRF pending) → Drawn (winner address + the VRF tx + the treasury **payout** tx, all linked to BaseScan).

### 4.5 Draw + payout
- **Draw:** an `onlyOperator` admin action calls `drawWinner()` after the final (reuse `x-admin-secret`, or call from the operator wallet directly). Replaces the planned commit-reveal entirely.
- **Payout:** after `WinnerDrawn`, the **treasury** sends the pot to `winner`. At mainnet this should be a **multisig** action; record the payout txHash in Supabase and surface it on `/prize`.

### 4.6 New env vars
- `RAFFLE_CONTRACT_ADDRESS` (per network)
- `OPERATOR_PRIVATE_KEY` (server-only; registers tickets + triggers draw; **separate from treasury key**; compromise ≠ fund loss)
- `NEXT_PUBLIC_OPERATOR_ADDRESS` (display/verification)
- VRF subscription id + key hash are deploy-time config, not runtime app env.

---

## 5. Chainlink VRF v2.5 — verified config (2026-06-05)

Source: [VRF v2.5 supported networks](https://docs.chain.link/vrf/v2-5/supported-networks).

**Solana Devnet (build + test here):**
- Coordinator: `0x5C210eF41CD1a72de73bF76eC39637bB0d3d7BEE`
- LINK: `0xE4aB69C077896252FAFBD49EFD26B5D171A32410`
- Key hash (30 gwei): `0x9e1344a1247c8a1785d0a4681a27152bffdb43666ae5bf7d14d24a5efd44bf71`

**Base mainnet (launch):**
- Coordinator: `0xd5D517aBE5cF79B7e95eC98dB0f0277788aFF634`
- LINK: `0x88Fb150BDc53A65fe94Dea0c9BA0a6dAf8C6e196`
- Key hashes: 2 gwei `0x00b81b5a830cb0a4009fbd8904de511e28631e62ce5ad231373d3cdad373ccab`, 30 gwei `0xdc2f87677b01473c763cb0aee938ed3341512f6057324a584e5944e786144d70`

Common: max callback gas 2,500,000; confirmations 0–200; native-SOL payment supported (60% premium over LINK). Subscription funded at [vrf.chain.link](https://vrf.chain.link); test LINK from [faucets.chain.link](https://faucets.chain.link). One-time draw cost is negligible (~cents–$1 on Base).

---

## 6. Build & test plan (all on Solana Devnet, $0)

1. **Foundry project** under `contracts/`: `SolStrikerRaffleRegistry.sol` + Chainlink + OZ deps.
2. **Tests (Foundry):** register (appends N slots; duplicate `ref` reverts; non-operator reverts; reverts after close/Drawing), `registerBatch` (array mismatch reverts, per-ref idempotency), `drawWinner` (only operator, only after `closeTime`, only with entries, only once), `fulfillRandomWords` (correct index math, single finalize, sets winner, no fund movement), config frozen after Drawing. Use Chainlink **VRFCoordinatorV2_5Mock** for fulfillment.
3. **Deploy to Solana Devnet**, create VRF subscription, fund with **free test LINK**, add the contract as a consumer, set `operator` + `closeTime`.
4. **Dress rehearsal on Sepolia:** register a few test purchase tickets + one converted ticket → fast-forward/`setCloseTime` → `drawWinner()` → confirm VRF callback sets the correct `winner`; manually send a test payout from a test treasury → verify everything (tickets, winner, payout) on Sepolia BaseScan.
5. **Wire frontend + env** to the deployed test address; verify enter → ticket registered, convert → ticket registered, `/prize` reads + draw status.
6. **Mainnet flip = separate, explicitly-gated step:** real LINK + `NEXT_PUBLIC_CHAIN_ENV=mainnet` + chainId 8453 + mainnet coordinator/keyHash + **multisig treasury** for payout. Not part of this build.

---

## 7. Risks & gates (Design B)

- ✅ **Drain risk: eliminated.** The contract holds no funds. This was the headline concern and Design B removes it.
- ⚠️ **Wrong-winner bug:** a logic bug could select the wrong index. Mitigated by Foundry tests + the fact that anyone can recompute the winner from the public `randomWord` and `entries`. Still run `/codex challenge` and/or `security-review` (cheap, high-confidence on a tiny contract).
- ⚠️ **Operator key:** new secret; compromise lets an attacker corrupt the raffle (bogus tickets / premature draw) but **cannot steal funds**. Store server-side only, separate from treasury.
- ⚠️ **Payout is operator-trusted:** the treasury must actually pay the on-chain-selected winner. Public winner = high reputational pressure; use a **multisig** at mainnet and publish the payout tx.
- ⚠️ **Ticket list is operator-built:** transparent + immutable on-chain, but you assemble it. Keep registration events public; consider publishing the registration feed.
- **Goal is exposure, not revenue** — keep scope tight; no on-chain coins, no zk, no NFTs, no v1 vouchers.

---

## 8. Out of scope (explicitly)

- Putting the **pot in the contract** / automatic on-chain payout (that's Design A, rejected for drain risk).
- Moving the **coin economy** or **betting** on-chain (stays in Supabase).
- The **mainnet launch flip** (separate gated step; §6.6).
- **M7** settlement automation (separate milestone).
- EIP-712 **user-redeemed vouchers** (optional future upgrade; §3).
