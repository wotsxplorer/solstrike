// Minimal env so server-only modules (lib/chain.ts) load during unit tests.
// These are NOT secrets — deterministic Solana devnet-style public keys.
process.env.NEXT_PUBLIC_SOLANA_CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "devnet";
process.env.TREASURY_PUBKEY = process.env.TREASURY_PUBKEY || "11111111111111111111111111111112";
process.env.PRIZE_VAULT_PUBKEY = process.env.PRIZE_VAULT_PUBKEY || "11111111111111111111111111111113";
process.env.SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
process.env.ENTRY_LAMPORTS = process.env.ENTRY_LAMPORTS || "100000000";
process.env.TREASURY_BPS = process.env.TREASURY_BPS || "1000";
process.env.ENTRIES_CLOSE_AT = process.env.ENTRIES_CLOSE_AT || "2026-07-14T00:00:00Z";
