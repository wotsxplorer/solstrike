# SOL Striker Onchain Plan

Football terms only.

## Match Ticket

- `0.1 SOL` per Match Ticket (`100_000_000` lamports).
- Each Match Ticket is one shot on goal.
- Max `100` Match Tickets per wallet.

## Split

Every ticket is split onchain:

- `0.09 SOL` -> Trophy Vault (`90_000_000` lamports)
- `0.01 SOL` -> Club side (`10_000_000` lamports)

## Scout Network / Assist Bonuses

Assist Bonuses are paid from the Club side only. The Trophy Vault always receives 90%.

- First Assist: `1%` = `0.001 SOL`
- Second Assist: `0.5%` = `0.0005 SOL`
- Third Assist: `0.25%` = `0.00025 SOL`

If an Assist level is missing or invalid, that amount stays with Club Treasury.

## Final Whistle / Golden Boot Draw

- There is only one Final Whistle, after the final match.
- Entries close at Final Whistle.
- One VRF result selects one winning Match Ticket.
- One winner takes the entire Trophy Vault.

## VRF boundary

The Anchor program currently has a `settle_golden_boot(vrf_randomness)` boundary that requires the configured `randomness_provider` signer. For production, wire this signer to a Switchboard/Pyth Entropy callback adapter so the randomness is verifiable and not team-selected.

Public copy:

> One tournament. One Trophy Vault. One Final Whistle. One Golden Boot winner.
>
> Every Match Ticket is one shot on goal. After the final match, verifiable randomness selects one winning ticket. Winner takes the Trophy Vault.
