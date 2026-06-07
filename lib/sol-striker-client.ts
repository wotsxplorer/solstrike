import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

const DEFAULT_DEVNET_PROGRAM_ID = "BxT3QqC5KFRPCYdb82j7fKF26SMhYKmviK2tBw2aaDET";

function resolveSolStrikerProgramId(): string {
  const configured = process.env.NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID;
  const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet";
  if (configured) return configured;
  if (cluster === "mainnet-beta") {
    throw new Error("Missing NEXT_PUBLIC_SOL_STRIKER_PROGRAM_ID for mainnet-beta");
  }
  return DEFAULT_DEVNET_PROGRAM_ID;
}

export const SOL_STRIKER_PROGRAM_ID = new PublicKey(resolveSolStrikerProgramId());

export const ZERO_ASSIST_PUBKEY = PublicKey.default;

export const ENTRY_LAMPORTS = 100_000_000n;
export const TROPHY_VAULT_LAMPORTS = 90_000_000n;
export const CLUB_SIDE_LAMPORTS = 10_000_000n;
export const FIRST_ASSIST_LAMPORTS = 1_000_000n;
export const SECOND_ASSIST_LAMPORTS = 500_000n;
export const THIRD_ASSIST_LAMPORTS = 250_000n;
export const MAX_TICKETS_PER_WALLET = 100;

const DISC = {
  buyMatchTicket: Uint8Array.from([167, 175, 156, 65, 171, 133, 84, 175]),
  closeEntries: Uint8Array.from([253, 235, 184, 82, 7, 50, 8, 208]),
  createTournament: Uint8Array.from([158, 137, 233, 231, 73, 132, 191, 68]),
  registerStriker: Uint8Array.from([240, 214, 247, 36, 118, 254, 64, 152]),
  settleGoldenBoot: Uint8Array.from([66, 18, 99, 23, 233, 149, 129, 125]),
} as const;

const TOURNAMENT_DISC = Buffer.from([175, 139, 119, 242, 115, 194, 57, 92]);
const WALLET_STATS_DISC = Buffer.from([96, 53, 96, 132, 136, 197, 236, 144]);
const TICKET_DISC = Buffer.from([41, 228, 24, 165, 78, 90, 235, 200]);

export type TournamentStatus = "Open" | "AwaitingVrf" | "Settled";

export interface TournamentAccount {
  authority: PublicKey;
  clubTreasury: PublicKey;
  randomnessProvider: PublicKey;
  finalMatchEndsAt: bigint;
  status: TournamentStatus;
  totalTickets: bigint;
  trophyVaultLamports: bigint;
  winningTicketIndex: bigint | null;
  winner: PublicKey | null;
  bump: number;
}

export interface WalletStatsAccount {
  owner: PublicKey;
  tournament: PublicKey;
  tickets: number;
  bump: number;
}

export interface TicketAccount {
  tournament: PublicKey;
  owner: PublicKey;
  index: bigint;
  bump: number;
}

function u64Le(value: bigint | number): Buffer {
  const out = Buffer.alloc(8);
  out.writeBigUInt64LE(BigInt(value));
  return out;
}

function i64Le(value: bigint | number): Buffer {
  const out = Buffer.alloc(8);
  out.writeBigInt64LE(BigInt(value));
  return out;
}

function readPubkey(data: Buffer, offset: number): PublicKey {
  return new PublicKey(data.subarray(offset, offset + 32));
}

function requireDisc(data: Buffer, disc: Buffer, label: string) {
  if (data.length < 8 || !data.subarray(0, 8).equals(disc)) {
    throw new Error(`${label} account discriminator mismatch`);
  }
}

export function tournamentPda(authority: PublicKey, finalMatchEndsAt: bigint | number): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("tournament"), authority.toBuffer(), i64Le(finalMatchEndsAt)],
    SOL_STRIKER_PROGRAM_ID,
  );
}

export function walletStatsPda(tournament: PublicKey, striker: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("wallet-stats"), tournament.toBuffer(), striker.toBuffer()],
    SOL_STRIKER_PROGRAM_ID,
  );
}

export function ticketPda(tournament: PublicKey, ticketIndex: bigint | number): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("ticket"), tournament.toBuffer(), u64Le(ticketIndex)],
    SOL_STRIKER_PROGRAM_ID,
  );
}

export function createTournamentIx(input: {
  authority: PublicKey;
  clubTreasury: PublicKey;
  finalMatchEndsAt: bigint | number;
  randomnessProvider: PublicKey;
  tournament?: PublicKey;
}): TransactionInstruction {
  const tournament = input.tournament ?? tournamentPda(input.authority, input.finalMatchEndsAt)[0];
  return new TransactionInstruction({
    programId: SOL_STRIKER_PROGRAM_ID,
    keys: [
      { pubkey: input.authority, isSigner: true, isWritable: true },
      { pubkey: input.clubTreasury, isSigner: false, isWritable: false },
      { pubkey: tournament, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([Buffer.from(DISC.createTournament), i64Le(input.finalMatchEndsAt), input.randomnessProvider.toBuffer()]),
  });
}

export function registerStrikerIx(input: {
  striker: PublicKey;
  tournament: PublicKey;
  walletStats?: PublicKey;
}): TransactionInstruction {
  const walletStats = input.walletStats ?? walletStatsPda(input.tournament, input.striker)[0];
  return new TransactionInstruction({
    programId: SOL_STRIKER_PROGRAM_ID,
    keys: [
      { pubkey: input.striker, isSigner: true, isWritable: true },
      { pubkey: input.tournament, isSigner: false, isWritable: false },
      { pubkey: walletStats, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(DISC.registerStriker),
  });
}

export function buyMatchTicketIx(input: {
  striker: PublicKey;
  tournament: PublicKey;
  totalTickets: bigint | number;
  clubTreasury: PublicKey;
  firstAssist?: PublicKey;
  secondAssist?: PublicKey;
  thirdAssist?: PublicKey;
  walletStats?: PublicKey;
  ticket?: PublicKey;
}): TransactionInstruction {
  const walletStats = input.walletStats ?? walletStatsPda(input.tournament, input.striker)[0];
  const ticket = input.ticket ?? ticketPda(input.tournament, input.totalTickets)[0];
  return new TransactionInstruction({
    programId: SOL_STRIKER_PROGRAM_ID,
    keys: [
      { pubkey: input.striker, isSigner: true, isWritable: true },
      { pubkey: input.tournament, isSigner: false, isWritable: true },
      { pubkey: walletStats, isSigner: false, isWritable: true },
      { pubkey: ticket, isSigner: false, isWritable: true },
      { pubkey: input.firstAssist ?? input.clubTreasury, isSigner: false, isWritable: true },
      { pubkey: input.secondAssist ?? input.clubTreasury, isSigner: false, isWritable: true },
      { pubkey: input.thirdAssist ?? input.clubTreasury, isSigner: false, isWritable: true },
      { pubkey: input.clubTreasury, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(DISC.buyMatchTicket),
  });
}

export function closeEntriesIx(input: { tournament: PublicKey; authority: PublicKey }): TransactionInstruction {
  return new TransactionInstruction({
    programId: SOL_STRIKER_PROGRAM_ID,
    keys: [
      { pubkey: input.tournament, isSigner: false, isWritable: true },
      { pubkey: input.authority, isSigner: true, isWritable: false },
    ],
    data: Buffer.from(DISC.closeEntries),
  });
}

export function settleGoldenBootIx(input: {
  tournament: PublicKey;
  randomnessProvider: PublicKey;
  winningTicket: PublicKey;
  winner: PublicKey;
  vrfRandomness: Uint8Array;
}): TransactionInstruction {
  if (input.vrfRandomness.length !== 32) throw new Error("vrfRandomness must be 32 bytes");
  return new TransactionInstruction({
    programId: SOL_STRIKER_PROGRAM_ID,
    keys: [
      { pubkey: input.tournament, isSigner: false, isWritable: true },
      { pubkey: input.randomnessProvider, isSigner: true, isWritable: false },
      { pubkey: input.winningTicket, isSigner: false, isWritable: false },
      { pubkey: input.winner, isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([Buffer.from(DISC.settleGoldenBoot), Buffer.from(input.vrfRandomness)]),
  });
}

export function decodeTournament(data: Buffer | Uint8Array): TournamentAccount {
  const buf = Buffer.from(data);
  requireDisc(buf, TOURNAMENT_DISC, "Tournament");
  let o = 8;
  const authority = readPubkey(buf, o); o += 32;
  const clubTreasury = readPubkey(buf, o); o += 32;
  const randomnessProvider = readPubkey(buf, o); o += 32;
  const finalMatchEndsAt = buf.readBigInt64LE(o); o += 8;
  const statusByte = buf.readUInt8(o); o += 1;
  const status = statusByte === 0 ? "Open" : statusByte === 1 ? "AwaitingVrf" : "Settled";
  const totalTickets = buf.readBigUInt64LE(o); o += 8;
  const trophyVaultLamports = buf.readBigUInt64LE(o); o += 8;
  const hasWinningTicket = buf.readUInt8(o); o += 1;
  const winningTicketIndex = hasWinningTicket ? buf.readBigUInt64LE(o) : null; o += 8;
  const hasWinner = buf.readUInt8(o); o += 1;
  const winner = hasWinner ? readPubkey(buf, o) : null; o += 32;
  const bump = buf.readUInt8(o);
  return { authority, clubTreasury, randomnessProvider, finalMatchEndsAt, status, totalTickets, trophyVaultLamports, winningTicketIndex, winner, bump };
}

export function decodeWalletStats(data: Buffer | Uint8Array): WalletStatsAccount {
  const buf = Buffer.from(data);
  requireDisc(buf, WALLET_STATS_DISC, "WalletStats");
  return {
    owner: readPubkey(buf, 8),
    tournament: readPubkey(buf, 40),
    tickets: buf.readUInt16LE(72),
    bump: buf.readUInt8(74),
  };
}

export function decodeTicket(data: Buffer | Uint8Array): TicketAccount {
  const buf = Buffer.from(data);
  requireDisc(buf, TICKET_DISC, "Ticket");
  return {
    tournament: readPubkey(buf, 8),
    owner: readPubkey(buf, 40),
    index: buf.readBigUInt64LE(72),
    bump: buf.readUInt8(80),
  };
}

export async function fetchTournament(connection: Connection, tournament: PublicKey): Promise<TournamentAccount | null> {
  const account = await connection.getAccountInfo(tournament, "confirmed");
  return account ? decodeTournament(account.data) : null;
}

export async function fetchWalletStats(connection: Connection, tournament: PublicKey, striker: PublicKey): Promise<WalletStatsAccount | null> {
  const account = await connection.getAccountInfo(walletStatsPda(tournament, striker)[0], "confirmed");
  return account ? decodeWalletStats(account.data) : null;
}

export async function fetchTicket(connection: Connection, tournament: PublicKey, ticketIndex: bigint | number): Promise<TicketAccount | null> {
  const account = await connection.getAccountInfo(ticketPda(tournament, ticketIndex)[0], "confirmed");
  return account ? decodeTicket(account.data) : null;
}

export async function sendAndConfirm(connection: Connection, tx: Transaction, signers: Keypair[]): Promise<string> {
  tx.feePayer ??= signers[0]?.publicKey;
  const latest = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = latest.blockhash;
  tx.sign(...signers);
  const signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const confirmation = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  if (confirmation.value.err) throw new Error(`transaction ${signature} failed: ${JSON.stringify(confirmation.value.err)}`);
  return signature;
}
