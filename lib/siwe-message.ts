/** Client/server byte-identical Solana sign-in message. */
export function buildSolanaSignInMessage(address: string, nonce: string): string {
  return `Sign in to Sol Striker\n\nWallet: ${address}\nNonce: ${nonce}`;
}

// Back-compat import name while the app migration is in progress.
export const buildSiweMessage = buildSolanaSignInMessage;
