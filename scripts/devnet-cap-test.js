#!/usr/bin/env node
/* Devnet 100-ticket cap test for Sol Striker.
 * - Attempts to top up one striker wallet from the devnet payer.
 * - If 100-ticket saturation is affordable, buys tickets 0..99 and proves #101 is rejected.
 * - If devnet SOL is insufficient, buys the largest affordable count and reports the exact funding blocker.
 */
const fs = require("fs");
const path = require("path");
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
const STRIKER_KEYPAIR = process.env.SOL_STRIKER_CAP_STRIKER || ".sol-striker-data/cap-striker.json";
const TARGET_TICKETS = Number(process.env.SOL_STRIKER_CAP_TARGET || 100);
const ENTRY = 100_000_000n;
const TROPHY = 90_000_000n;
const CLUB = 10_000_000n;
const PER_TICKET_BUDGET = 103_000_000; // 0.1 SOL entry + PDA rent/fees safety buffer.
const STRIKER_STARTUP_BUDGET = 20_000_000; // register wallet_stats rent + tx fees buffer.
const PAYER_RESERVE = 200_000_000; // keep payer alive for tournament/rent/future smoke tests.
const D = {
  create: Buffer.from([158, 137, 233, 231, 73, 132, 191, 68]),
  register: Buffer.from([240, 214, 247, 36, 118, 254, 64, 152]),
  buy: Buffer.from([167, 175, 156, 65, 171, 133, 84, 175]),
};
const TOURNAMENT_DISC = Buffer.from([175, 139, 119, 242, 115, 194, 57, 92]);
const WALLET_STATS_DISC = Buffer.from([96, 53, 96, 132, 136, 197, 236, 144]);
function loadKeypair(file) { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8")))); }
function saveGenerated(file) { fs.mkdirSync(path.dirname(file), { recursive: true }); const kp = Keypair.generate(); fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey))); return kp; }
function u64(v) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; }
function i64(v) { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; }
function pda(seeds) { return PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0]; }
function tournamentPda(authority, finalEnds) { return pda([Buffer.from("tournament"), authority.toBuffer(), i64(finalEnds)]); }
function walletStatsPda(tournament, striker) { return pda([Buffer.from("wallet-stats"), tournament.toBuffer(), striker.toBuffer()]); }
function ticketPda(tournament, index) { return pda([Buffer.from("ticket"), tournament.toBuffer(), u64(index)]); }
function pk(data, off) { return new PublicKey(data.subarray(off, off + 32)); }
function checkDisc(data, disc, label) { if (!data.subarray(0, 8).equals(disc)) throw new Error(`${label} discriminator mismatch`); }
function decodeTournament(data) { data = Buffer.from(data); checkDisc(data, TOURNAMENT_DISC, "Tournament"); let o=8+32+32+32+8+1; return { totalTickets:data.readBigUInt64LE(o), trophyVaultLamports:data.readBigUInt64LE(o+8) }; }
function decodeWalletStats(data) { data = Buffer.from(data); checkDisc(data, WALLET_STATS_DISC, "WalletStats"); return { owner: pk(data, 8), tournament: pk(data, 40), tickets: data.readUInt16LE(72) }; }
function ixCreate(authority, clubTreasury, tournament, finalEnds, randomnessProvider) { return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
  { pubkey: authority, isSigner: true, isWritable: true }, { pubkey: clubTreasury, isSigner: false, isWritable: false },
  { pubkey: tournament, isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
], data: Buffer.concat([D.create, i64(finalEnds), randomnessProvider.toBuffer()]) }); }
function ixRegister(striker, tournament) { return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
  { pubkey: striker, isSigner: true, isWritable: true }, { pubkey: tournament, isSigner: false, isWritable: false },
  { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
], data: D.register }); }
function ixBuy(striker, tournament, totalTickets, clubTreasury) { return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
  { pubkey: striker, isSigner: true, isWritable: true }, { pubkey: tournament, isSigner: false, isWritable: true },
  { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true }, { pubkey: ticketPda(tournament, totalTickets), isSigner: false, isWritable: true },
  { pubkey: clubTreasury, isSigner: false, isWritable: true }, { pubkey: clubTreasury, isSigner: false, isWritable: true }, { pubkey: clubTreasury, isSigner: false, isWritable: true },
  { pubkey: clubTreasury, isSigner: false, isWritable: true }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
], data: D.buy }); }
async function send(connection, signers, ixs, label) {
  const tx = new Transaction().add(...ixs); tx.feePayer = signers[0].publicKey;
  const latest = await connection.getLatestBlockhash("confirmed"); tx.recentBlockhash = latest.blockhash; tx.sign(...signers);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const conf = await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
  if (conf.value.err) throw new Error(`${label} failed ${sig}: ${JSON.stringify(conf.value.err)}`);
  console.log(`✓ ${label}: ${sig}`); return sig;
}
async function expectFail(connection, signers, ixs, label) {
  const tx = new Transaction().add(...ixs); tx.feePayer = signers[0].publicKey;
  const latest = await connection.getLatestBlockhash("confirmed"); tx.recentBlockhash = latest.blockhash; tx.sign(...signers);
  try {
    const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
    const conf = await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
    if (!conf.value.err) throw new Error(`${label} unexpectedly succeeded: ${sig}`);
    console.log(`✓ ${label} blocked on-chain at confirmation: ${sig} err=${JSON.stringify(conf.value.err)}`);
    return { sig, err: conf.value.err };
  } catch (e) {
    console.log(`✓ ${label} blocked by preflight: ${String(e.message || e)}`);
    return { preflight: String(e.message || e) };
  }
}
async function account(connection, pubkey) { const a = await connection.getAccountInfo(pubkey, "confirmed"); if (!a) throw new Error(`missing account ${pubkey}`); return a; }
function sol(lamports) { return Number(lamports) / LAMPORTS_PER_SOL; }
function affordableTickets(strikerLamports) {
  const available = Math.max(0, strikerLamports - STRIKER_STARTUP_BUDGET);
  return Math.max(0, Math.min(TARGET_TICKETS, Math.floor(available / PER_TICKET_BUDGET)));
}
async function maybeTopUpStriker(connection, payer, striker) {
  let payerBal = await connection.getBalance(payer.publicKey, "confirmed");
  let strikerBal = await connection.getBalance(striker.publicKey, "confirmed");
  const targetLamports = STRIKER_STARTUP_BUDGET + TARGET_TICKETS * PER_TICKET_BUDGET;
  const shortfall = Math.max(0, targetLamports - strikerBal);
  const spendableFromPayer = Math.max(0, payerBal - PAYER_RESERVE);
  const topUp = Math.min(shortfall, spendableFromPayer);
  if (topUp > 0) {
    await send(connection, [payer], [SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: striker.publicKey, lamports: topUp })], `top up cap striker ${sol(topUp).toFixed(6)} SOL`);
    payerBal = await connection.getBalance(payer.publicKey, "confirmed");
    strikerBal = await connection.getBalance(striker.publicKey, "confirmed");
  }
  return { payerBal, strikerBal, targetLamports, shortfall: Math.max(0, targetLamports - strikerBal) };
}
async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const payer = loadKeypair(PAYER_KEYPAIR);
  const striker = fs.existsSync(STRIKER_KEYPAIR) ? loadKeypair(STRIKER_KEYPAIR) : saveGenerated(STRIKER_KEYPAIR);
  // Use the saved payer as Club Treasury for devnet cap tests so Club-side lamports stay recoverable.
  const club = payer;
  const program = await connection.getAccountInfo(PROGRAM_ID, "confirmed");
  if (!program || !program.executable) throw new Error(`program ${PROGRAM_ID} must be executable on devnet`);
  const funding = await maybeTopUpStriker(connection, payer, striker);
  const maxTickets = affordableTickets(funding.strikerBal);
  console.log(JSON.stringify({ rpcUrl: RPC_URL, programId: PROGRAM_ID.toBase58(), payer: payer.publicKey.toBase58(), payerSol: sol(funding.payerBal), striker: striker.publicKey.toBase58(), strikerSol: sol(funding.strikerBal), targetTickets: TARGET_TICKETS, affordableTickets: maxTickets, fullCapAffordable: maxTickets >= TARGET_TICKETS, remainingShortfallSol: sol(funding.shortfall) }, null, 2));
  if (maxTickets < 1) throw new Error(`not enough devnet SOL to buy even one cap-test ticket. Fund ${striker.publicKey.toBase58()} and rerun npm run devnet:smoke:full-cap`);

  const finalEnds = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const tournament = tournamentPda(payer.publicKey, finalEnds);
  await send(connection, [payer], [ixCreate(payer.publicKey, club.publicKey, tournament, finalEnds, payer.publicKey)], "Cap tournament created");
  await send(connection, [striker], [ixRegister(striker.publicKey, tournament)], "Cap striker registered");
  const sigs = [];
  for (let i = 0n; i < BigInt(maxTickets); i++) {
    try {
      sigs.push(await send(connection, [striker], [ixBuy(striker.publicKey, tournament, i, club.publicKey)], `Cap ticket ${i} bought`));
    } catch (e) {
      console.warn(`Stopped at ticket ${i}: ${String(e.message || e)}`);
      break;
    }
    if ((i + 1n) % 10n === 0n || i + 1n === BigInt(maxTickets)) {
      const stats = decodeWalletStats((await account(connection, walletStatsPda(tournament, striker.publicKey))).data);
      console.log(`progress tickets=${stats.tickets}`);
    }
  }
  const stats = decodeWalletStats((await account(connection, walletStatsPda(tournament, striker.publicKey))).data);
  const t = decodeTournament((await account(connection, tournament)).data);
  if (stats.tickets !== sigs.length) throw new Error(`expected wallet_stats.tickets=${sigs.length} got ${stats.tickets}`);
  if (t.totalTickets !== BigInt(sigs.length)) throw new Error(`expected tournament.totalTickets=${sigs.length} got ${t.totalTickets}`);
  if (t.trophyVaultLamports !== TROPHY * BigInt(sigs.length)) throw new Error(`expected trophy vault ${TROPHY * BigInt(sigs.length)} got ${t.trophyVaultLamports}`);

  let blocked101 = null;
  if (sigs.length === TARGET_TICKETS) {
    blocked101 = await expectFail(connection, [striker], [ixBuy(striker.publicKey, tournament, BigInt(TARGET_TICKETS), club.publicKey)], "Cap ticket 101");
    const statsAfter = decodeWalletStats((await account(connection, walletStatsPda(tournament, striker.publicKey))).data);
    if (statsAfter.tickets !== TARGET_TICKETS) throw new Error(`ticket #101 mutated stats to ${statsAfter.tickets}`);
  }

  console.log(JSON.stringify({
    ok: sigs.length === TARGET_TICKETS,
    partial: sigs.length < TARGET_TICKETS,
    tournament: tournament.toBase58(),
    striker: striker.publicKey.toBase58(),
    ticketsBought: sigs.length,
    walletStatsTickets: stats.tickets,
    totalTickets: t.totalTickets.toString(),
    trophyVaultLamports: t.trophyVaultLamports.toString(),
    lastTicketSig: sigs[sigs.length - 1],
    blocked101,
    blocker: sigs.length < TARGET_TICKETS ? `devnet SOL limited: bought ${sigs.length}/${TARGET_TICKETS}; fund ${striker.publicKey.toBase58()} to at least ${(STRIKER_STARTUP_BUDGET + TARGET_TICKETS * PER_TICKET_BUDGET) / LAMPORTS_PER_SOL} SOL and rerun npm run devnet:smoke:full-cap` : null,
  }, null, 2));
}
main().catch((err) => { console.error("Cap test failed:", err.message || err); process.exit(1); });
