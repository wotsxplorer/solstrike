#!/usr/bin/env node
/* Real devnet referral test: code attribution -> ticket buy -> first assist payout -> self-ref block. */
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
const STORE_PATH = process.env.SOL_STRIKER_REFERRAL_STORE_PATH || path.join(process.cwd(), ".sol-striker-data", "referrals.json");
const ENTRY = 100_000_000n;
const TROPHY = 90_000_000n;
const CLUB = 10_000_000n;
const FIRST = 1_000_000n;
const D = {
  create: Buffer.from([158, 137, 233, 231, 73, 132, 191, 68]),
  register: Buffer.from([240, 214, 247, 36, 118, 254, 64, 152]),
  buy: Buffer.from([167, 175, 156, 65, 171, 133, 84, 175]),
};
const TOURNAMENT_DISC = Buffer.from([175, 139, 119, 242, 115, 194, 57, 92]);
const WALLET_STATS_DISC = Buffer.from([96, 53, 96, 132, 136, 197, 236, 144]);

function loadKeypair(file) { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8")))); }
function u64(v) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; }
function i64(v) { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; }
function pda(seeds) { return PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0]; }
function tournamentPda(authority, finalEnds) { return pda([Buffer.from("tournament"), authority.toBuffer(), i64(finalEnds)]); }
function walletStatsPda(tournament, striker) { return pda([Buffer.from("wallet-stats"), tournament.toBuffer(), striker.toBuffer()]); }
function ticketPda(tournament, index) { return pda([Buffer.from("ticket"), tournament.toBuffer(), u64(index)]); }
function pk(data, off) { return new PublicKey(data.subarray(off, off + 32)); }
function decodeTournament(data) {
  data = Buffer.from(data);
  if (!data.subarray(0, 8).equals(TOURNAMENT_DISC)) throw new Error("Tournament discriminator mismatch");
  let o = 8 + 32 + 32 + 32 + 8 + 1;
  const totalTickets = data.readBigUInt64LE(o); o += 8;
  const trophyVaultLamports = data.readBigUInt64LE(o);
  return { totalTickets, trophyVaultLamports };
}
function decodeWalletStats(data) {
  data = Buffer.from(data);
  if (!data.subarray(0, 8).equals(WALLET_STATS_DISC)) throw new Error("WalletStats discriminator mismatch");
  return { owner: pk(data, 8), tickets: data.readUInt16LE(72) };
}
function ixCreate(authority, clubTreasury, tournament, finalEnds, randomnessProvider) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: authority, isSigner: true, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: false },
    { pubkey: tournament, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: Buffer.concat([D.create, i64(finalEnds), randomnessProvider.toBuffer()]) });
}
function ixRegister(striker, tournament) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: striker, isSigner: true, isWritable: true },
    { pubkey: tournament, isSigner: false, isWritable: false },
    { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: D.register });
}
function ixBuy(striker, tournament, totalTickets, clubTreasury, firstAssist) {
  return new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: striker, isSigner: true, isWritable: true },
    { pubkey: tournament, isSigner: false, isWritable: true },
    { pubkey: walletStatsPda(tournament, striker), isSigner: false, isWritable: true },
    { pubkey: ticketPda(tournament, totalTickets), isSigner: false, isWritable: true },
    { pubkey: firstAssist, isSigner: false, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: D.buy });
}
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
  return send(connection, [from], [SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to.publicKey, lamports: Math.floor(sol * LAMPORTS_PER_SOL) })], `fund ${to.publicKey.toBase58().slice(0, 6)} ${sol} SOL`);
}
function assert(cond, msg) { if (!cond) throw new Error(`ASSERT: ${msg}`); }
function normCode(input) { return String(input || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16); }
function normWallet(w) { return String(w).trim().toLowerCase(); }
function codeFromWallet(w) { const clean = String(w).replace(/[^A-Za-z0-9]/g, "").toUpperCase(); return normCode(`SS${clean.slice(0, 4)}${clean.slice(-4)}`); }
function readStore() {
  try { return JSON.parse(fs.readFileSync(STORE_PATH, "utf8")); }
  catch { return { version: 1, profiles: [], attributions: [], rewards: [], updatedAt: new Date().toISOString() }; }
}
function writeStore(s) { fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true }); s.updatedAt = new Date().toISOString(); fs.writeFileSync(STORE_PATH, JSON.stringify(s, null, 2) + "\n"); }
function ensureProfile(wallet) {
  const s = readStore(); const n = normWallet(wallet.toBase58());
  let p = s.profiles.find(x => normWallet(x.walletAddress) === n);
  if (!p) { p = { walletAddress: wallet.toBase58(), code: codeFromWallet(wallet.toBase58()), createdAt: new Date().toISOString() }; s.profiles.push(p); writeStore(s); }
  return p;
}
function captureReferral(buyer, code) {
  const s = readStore(); const c = normCode(code); const b = normWallet(buyer.toBase58());
  const p = s.profiles.find(x => normCode(x.code) === c);
  if (!p) return { ok: false, reason: "unknown referral code" };
  if (normWallet(p.walletAddress) === b) return { ok: false, reason: "self-referral blocked" };
  const existing = s.attributions.find(x => normWallet(x.walletAddress) === b);
  if (existing) return { ok: true, attribution: existing, alreadyCaptured: true };
  const attribution = { walletAddress: buyer.toBase58(), referrerWallet: p.walletAddress, code: c, createdAt: new Date().toISOString() };
  s.attributions.push(attribution); writeStore(s); return { ok: true, attribution, alreadyCaptured: false };
}
function recordReward(buyer, referrer, code, txHash) {
  const s = readStore();
  let r = s.rewards.find(x => x.txHash === txHash);
  if (!r) { r = { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, buyerWallet: buyer.toBase58(), referrerWallet: referrer.toBase58(), code: normCode(code), txHash, lamports: FIRST.toString(), status: "paid", createdAt: new Date().toISOString() }; s.rewards.push(r); writeStore(s); }
  return r;
}
async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const payer = loadKeypair(PAYER_KEYPAIR);
  const club = Keypair.generate();
  const referrer = Keypair.generate();
  const buyer = Keypair.generate();
  const program = await connection.getAccountInfo(PROGRAM_ID, "confirmed");
  assert(program && program.executable, `program ${PROGRAM_ID} executable`);
  console.log(`Program executable: ${PROGRAM_ID}`);
  console.log(`Payer: ${payer.publicKey}`);
  await fund(connection, payer, club, 0.01);
  await fund(connection, payer, referrer, 0.01);
  await fund(connection, payer, buyer, 0.25);

  const profile = ensureProfile(referrer.publicKey);
  console.log(`✓ Referral code generated: ${profile.code} -> ${profile.walletAddress}`);
  const captured = captureReferral(buyer.publicKey, profile.code);
  assert(captured.ok, `buyer attribution captured: ${JSON.stringify(captured)}`);
  console.log(`✓ Referral captured: buyer=${buyer.publicKey} referrer=${captured.attribution.referrerWallet} code=${captured.attribution.code}`);
  const self = captureReferral(referrer.publicKey, profile.code);
  assert(!self.ok && self.reason === "self-referral blocked", `self referral blocked, got ${JSON.stringify(self)}`);
  console.log(`✓ Self-referral blocked: ${self.reason}`);

  const finalEnds = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const tournament = tournamentPda(payer.publicKey, finalEnds);
  const createSig = await send(connection, [payer], [ixCreate(payer.publicKey, club.publicKey, tournament, finalEnds, payer.publicKey)], "Referral tournament created");
  const registerSig = await send(connection, [buyer], [ixRegister(buyer.publicKey, tournament)], "Buyer striker registered");
  const beforeReferrer = BigInt(await connection.getBalance(referrer.publicKey));
  const beforeClub = BigInt(await connection.getBalance(club.publicKey));
  const buySig = await send(connection, [buyer], [ixBuy(buyer.publicKey, tournament, 0n, club.publicKey, referrer.publicKey)], "Referral ticket bought + First Assist paid");
  const afterReferrer = BigInt(await connection.getBalance(referrer.publicKey));
  const afterClub = BigInt(await connection.getBalance(club.publicKey));
  const t = decodeTournament((await account(connection, tournament)).data);
  const stats = decodeWalletStats((await account(connection, walletStatsPda(tournament, buyer.publicKey))).data);
  assert(t.totalTickets === 1n, "one ticket recorded");
  assert(t.trophyVaultLamports === TROPHY, "0.09 SOL credited to Trophy Vault");
  assert(stats.tickets === 1, "buyer wallet_stats.tickets incremented");
  assert(afterReferrer - beforeReferrer === FIRST, `referrer received ${FIRST} lamports`);
  assert(afterClub - beforeClub === CLUB - FIRST, `club got remainder ${CLUB - FIRST}`);
  const reward = recordReward(buyer.publicKey, referrer.publicKey, profile.code, buySig);
  console.log(`✓ Referral reward ledger credited: ${reward.lamports} lamports paid to ${reward.referrerWallet}`);
  console.log(JSON.stringify({
    ok: true,
    createSig,
    registerSig,
    buySig,
    explorer: {
      create: `https://explorer.solana.com/tx/${createSig}?cluster=devnet`,
      register: `https://explorer.solana.com/tx/${registerSig}?cluster=devnet`,
      buy: `https://explorer.solana.com/tx/${buySig}?cluster=devnet`,
    },
    referral: { code: profile.code, buyer: buyer.publicKey.toBase58(), referrer: referrer.publicKey.toBase58(), paidLamports: FIRST.toString() },
    split: { trophyVaultLamports: t.trophyVaultLamports.toString(), clubLamports: (afterClub - beforeClub).toString(), firstAssistLamports: (afterReferrer - beforeReferrer).toString() },
    walletStatsTickets: stats.tickets,
    selfReferral: self,
  }, null, 2));
}
main().catch(err => { console.error("Referral devnet test failed:", err); process.exit(1); });
