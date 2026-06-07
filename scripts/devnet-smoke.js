#!/usr/bin/env node
/* Devnet lifecycle smoke test for Sol Striker Anchor program, without Anchor runtime deps. */
const fs = require("fs");
const crypto = require("crypto");
const {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
  clusterApiUrl,
} = require("@solana/web3.js");

const PROGRAM_ID = new PublicKey(process.env.SOL_STRIKER_PROGRAM_ID || "BxT3QqC5KFRPCYdb82j7fKF26SMhYKmviK2tBw2aaDET");
const RPC_URL = process.env.SOLANA_RPC_URL || clusterApiUrl("devnet");
const PAYER_KEYPAIR = process.env.SOL_STRIKER_PAYER || "/opt/data/.sol-striker-keys/devnet-payer.json";
const ENTRY = 100_000_000n;
const TROPHY = 90_000_000n;
const CLUB = 10_000_000n;
const FIRST = 1_000_000n;
const SECOND = 500_000n;
const THIRD = 250_000n;
const STATUS = ["Open", "AwaitingVrf", "Settled"];
const D = {
  create: Buffer.from([158, 137, 233, 231, 73, 132, 191, 68]),
  register: Buffer.from([240, 214, 247, 36, 118, 254, 64, 152]),
  buy: Buffer.from([167, 175, 156, 65, 171, 133, 84, 175]),
  close: Buffer.from([253, 235, 184, 82, 7, 50, 8, 208]),
  settle: Buffer.from([66, 18, 99, 23, 233, 149, 129, 125]),
};
const TOURNAMENT_DISC = Buffer.from([175, 139, 119, 242, 115, 194, 57, 92]);
const WALLET_STATS_DISC = Buffer.from([96, 53, 96, 132, 136, 197, 236, 144]);
const TICKET_DISC = Buffer.from([41, 228, 24, 165, 78, 90, 235, 200]);

function loadKeypair(path) { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(path, "utf8")))); }
function u64(v) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; }
function i64(v) { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; }
function pda(seeds) { return PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0]; }
function tournamentPda(authority, finalEnds) { return pda([Buffer.from("tournament"), authority.toBuffer(), i64(finalEnds)]); }
function walletStatsPda(tournament, striker) { return pda([Buffer.from("wallet-stats"), tournament.toBuffer(), striker.toBuffer()]); }
function ticketPda(tournament, index) { return pda([Buffer.from("ticket"), tournament.toBuffer(), u64(index)]); }
function pk(data, off) { return new PublicKey(data.subarray(off, off + 32)); }
function checkDisc(data, disc, label) { if (!data.subarray(0, 8).equals(disc)) throw new Error(`${label} discriminator mismatch`); }
function decodeTournament(data) {
  data = Buffer.from(data); checkDisc(data, TOURNAMENT_DISC, "Tournament");
  let o = 8; const authority = pk(data, o); o += 32; const clubTreasury = pk(data, o); o += 32; const randomnessProvider = pk(data, o); o += 32;
  const finalMatchEndsAt = data.readBigInt64LE(o); o += 8; const status = STATUS[data.readUInt8(o)] || "Unknown"; o += 1;
  const totalTickets = data.readBigUInt64LE(o); o += 8; const trophyVaultLamports = data.readBigUInt64LE(o); o += 8;
  const hasIndex = data.readUInt8(o); o += 1; const winningTicketIndex = hasIndex ? data.readBigUInt64LE(o) : null; o += 8;
  const hasWinner = data.readUInt8(o); o += 1; const winner = hasWinner ? pk(data, o) : null;
  return { authority, clubTreasury, randomnessProvider, finalMatchEndsAt, status, totalTickets, trophyVaultLamports, winningTicketIndex, winner };
}
function decodeWalletStats(data) { data = Buffer.from(data); checkDisc(data, WALLET_STATS_DISC, "WalletStats"); return { owner: pk(data, 8), tournament: pk(data, 40), tickets: data.readUInt16LE(72) }; }
function decodeTicket(data) { data = Buffer.from(data); checkDisc(data, TICKET_DISC, "Ticket"); return { tournament: pk(data, 8), owner: pk(data, 40), index: data.readBigUInt64LE(72) }; }
function ixCreate(authority, clubTreasury, tournament, finalEnds, randomnessProvider) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: authority, isSigner: true, isWritable: true }, { pubkey: clubTreasury, isSigner: false, isWritable: false },
    { pubkey: tournament, isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: Buffer.concat([D.create, i64(finalEnds), randomnessProvider.toBuffer()]) });
}
function ixRegister(striker, tournament) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: striker, isSigner: true, isWritable: true }, { pubkey: tournament, isSigner: false, isWritable: false },
    { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: D.register });
}
function ixBuy(striker, tournament, totalTickets, clubTreasury, first, second, third) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: striker, isSigner: true, isWritable: true }, { pubkey: tournament, isSigner: false, isWritable: true },
    { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true }, { pubkey: ticketPda(tournament, totalTickets), isSigner: false, isWritable: true },
    { pubkey: first, isSigner: false, isWritable: true }, { pubkey: second, isSigner: false, isWritable: true }, { pubkey: third, isSigner: false, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: D.buy });
}
function ixClose(tournament, authority) { return new TransactionInstruction({ programId: PROGRAM_ID, keys: [{ pubkey: tournament, isSigner: false, isWritable: true }, { pubkey: authority, isSigner: true, isWritable: false }], data: D.close }); }
function ixSettle(tournament, randomnessProvider, winningTicket, winner, randomness) { return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
  { pubkey: tournament, isSigner: false, isWritable: true }, { pubkey: randomnessProvider, isSigner: true, isWritable: false }, { pubkey: winningTicket, isSigner: false, isWritable: false }, { pubkey: winner, isSigner: false, isWritable: true },
], data: Buffer.concat([D.settle, randomness]) }); }
async function send(connection, signers, ixs, label) {
  const tx = new Transaction().add(...ixs); tx.feePayer = signers[0].publicKey;
  const latest = await connection.getLatestBlockhash("confirmed"); tx.recentBlockhash = latest.blockhash; tx.sign(...signers);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const conf = await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
  if (conf.value.err) throw new Error(`${label} failed ${sig}: ${JSON.stringify(conf.value.err)}`);
  console.log(`✓ ${label}: ${sig}`); return sig;
}
async function account(connection, pubkey) { const a = await connection.getAccountInfo(pubkey, "confirmed"); if (!a) throw new Error(`missing account ${pubkey}`); return a; }
async function fund(connection, from, to, sol) {
  await send(connection, [from], [SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to.publicKey, lamports: Math.floor(sol * LAMPORTS_PER_SOL) })], `fund ${to.publicKey.toBase58().slice(0, 6)} ${sol} SOL`);
}
function assert(cond, msg) { if (!cond) throw new Error(`ASSERT: ${msg}`); }
async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const payer = loadKeypair(PAYER_KEYPAIR);
  const club = Keypair.generate(); const first = Keypair.generate(); const second = Keypair.generate(); const third = Keypair.generate();
  const strikers = [Keypair.generate(), Keypair.generate(), Keypair.generate()];
  const program = await connection.getAccountInfo(PROGRAM_ID, "confirmed");
  assert(program && program.executable, `program ${PROGRAM_ID} must be executable on devnet`);
  console.log(`Program executable: ${PROGRAM_ID}`);
  console.log(`Authority/randomness provider: ${payer.publicKey}`);
  for (const kp of [club, first, second, third]) await fund(connection, payer, kp, 0.01);
  for (const kp of strikers) await fund(connection, payer, kp, 0.25);

  const finalEnds = BigInt(Math.floor(Date.now() / 1000) + 35);
  const tournament = tournamentPda(payer.publicKey, finalEnds);
  await send(connection, [payer], [ixCreate(payer.publicKey, club.publicKey, tournament, finalEnds, payer.publicKey)], "Tournament created");
  let t = decodeTournament((await account(connection, tournament)).data);
  assert(t.status === "Open", "tournament open"); assert(t.totalTickets === 0n, "zero initial tickets");

  for (const s of strikers) await send(connection, [s], [ixRegister(s.publicKey, tournament)], `Striker registered ${s.publicKey.toBase58().slice(0, 6)}`);
  const beforeClub = BigInt(await connection.getBalance(club.publicKey));
  const beforeFirst = BigInt(await connection.getBalance(first.publicKey));
  const beforeSecond = BigInt(await connection.getBalance(second.publicKey));
  const beforeThird = BigInt(await connection.getBalance(third.publicKey));


  await send(connection, [strikers[0]], [ixBuy(strikers[0].publicKey, tournament, 0n, club.publicKey, first.publicKey, club.publicKey, club.publicKey)], "Ticket 0 bought + First Assist");
  await send(connection, [strikers[1]], [ixBuy(strikers[1].publicKey, tournament, 1n, club.publicKey, first.publicKey, second.publicKey, third.publicKey)], "Ticket 1 bought + First/Second/Third Assist");
  await send(connection, [strikers[2]], [ixBuy(strikers[2].publicKey, tournament, 2n, club.publicKey, club.publicKey, club.publicKey, club.publicKey)], "Ticket 2 bought no assists");

  t = decodeTournament((await account(connection, tournament)).data);
  assert(t.totalTickets === 3n, "3 total tickets");
  assert(t.trophyVaultLamports === TROPHY * 3n, "0.09 SOL per ticket in Trophy Vault counter");
  assert(BigInt(await connection.getBalance(tournament)) >= TROPHY * 3n, "PDA lamports hold Trophy Vault");
  assert(BigInt(await connection.getBalance(first.publicKey)) - beforeFirst === FIRST * 2n, "First Assist paid twice");
  assert(BigInt(await connection.getBalance(second.publicKey)) - beforeSecond === SECOND, "Second Assist paid once");
  assert(BigInt(await connection.getBalance(third.publicKey)) - beforeThird === THIRD, "Third Assist paid once");
  assert(BigInt(await connection.getBalance(club.publicKey)) - beforeClub === (CLUB - FIRST) + (CLUB - FIRST - SECOND - THIRD) + CLUB, "Club side received remainders");
  const statsOne = decodeWalletStats((await account(connection, walletStatsPda(tournament, strikers[1].publicKey))).data);
  assert(statsOne.tickets === 1, `wallet stats ticket count updated, got ${statsOne.tickets}`);
  assert(decodeTicket((await account(connection, ticketPda(tournament, 1n))).data).owner.equals(strikers[1].publicKey), "ticket owner recorded");
  console.log("✓ Trophy Vault, Club side, Assist bonuses, wallet stats, and ticket PDAs verified");

  const ms = Number(finalEnds) * 1000 - Date.now() + 2500;
  if (ms > 0) { console.log(`Waiting ${Math.ceil(ms / 1000)}s for Final Whistle...`); await new Promise(r => setTimeout(r, ms)); }
  await send(connection, [payer], [ixClose(tournament, payer.publicKey)], "Final Whistle closed entries");
  t = decodeTournament((await account(connection, tournament)).data);
  assert(t.status === "AwaitingVrf", "status awaiting VRF");

  const randomness = Buffer.alloc(32); randomness.writeBigUInt64LE(1n); crypto.randomFillSync(randomness, 8);
  const winningIndex = 1n; const winningTicket = ticketPda(tournament, winningIndex); const winner = strikers[1].publicKey;
  const beforeGoldenBootWinner = BigInt(await connection.getBalance(winner));
  await send(connection, [payer], [ixSettle(tournament, payer.publicKey, winningTicket, winner, randomness)], "Golden Boot settled");
  t = decodeTournament((await account(connection, tournament)).data);
  assert(t.status === "Settled", "status settled"); assert(t.winningTicketIndex === winningIndex, "winning ticket index recorded"); assert(t.winner && t.winner.equals(winner), "winner recorded"); assert(t.trophyVaultLamports === 0n, "Trophy Vault counter zeroed");
  assert(BigInt(await connection.getBalance(winner)) - beforeGoldenBootWinner === TROPHY * 3n, "winner received exact Trophy Vault payout");
  console.log("✓ Golden Boot winner received full Trophy Vault");
  console.log(JSON.stringify({ ok: true, rpcUrl: RPC_URL, programId: PROGRAM_ID.toBase58(), tournament: tournament.toBase58(), totalTickets: "3", winner: winner.toBase58(), winningTicketIndex: "1" }, null, 2));
}
main().catch((err) => { console.error("Smoke failed:", err); process.exit(1); });
