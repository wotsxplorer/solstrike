export async function registerTicketsOnChain(
  wallet: string,
  count: number,
  ref: string,
): Promise<{ ok: true; skipped: true; wallet: string; count: number; ref: string }> {
  // Sol Striker v1 records raffle tickets in Supabase. A Solana on-chain raffle
  // registry can be added later once the program IDL is finalized.
  return { ok: true, skipped: true, wallet, count, ref };
}

export async function getRaffleState(): Promise<{
  onChain: false;
  registeredTickets: number;
  drawn: false;
  winner: null;
}> {
  return { onChain: false, registeredTickets: 0, drawn: false, winner: null };
}

export async function drawWinnerOnChain(): Promise<string> {
  throw new Error("Solana raffle program is not deployed yet; draw from Supabase/admin flow for v1.");
}
