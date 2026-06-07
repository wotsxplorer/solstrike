#!/usr/bin/env node
const fs = require("fs");
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, clusterApiUrl } = require("@solana/web3.js");
const PROGRAM_ID = new PublicKey(process.env.SOL_STRIKER_PROGRAM_ID || "BxT3QqC5KFRPCYdb82j7fKF26SMhYKmviK2tBw2aaDET");
const RPC_URL = process.env.SOLANA_RPC_URL || clusterApiUrl("devnet");
const PAYER_KEYPAIR = process.env.SOL_STRIKER_PAYER || "/opt/data/.sol-striker-keys/devnet-payer.json";
const FINAL_MATCH_ENDS_AT = process.env.FINAL_MATCH_ENDS_AT || "2026-07-14T00:00:00Z";
const CREATE_DISC = Buffer.from([158, 137, 233, 231, 73, 132, 191, 68]);
function loadKeypair(path) { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(path, "utf8")))); }
function i64(v) { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; }
function tournamentPda(authority, finalEnds) { return PublicKey.findProgramAddressSync([Buffer.from("tournament"), authority.toBuffer(), i64(finalEnds)], PROGRAM_ID)[0]; }
async function send(connection, payer, ix) {
  const tx = new Transaction().add(ix); tx.feePayer = payer.publicKey;
  const latest = await connection.getLatestBlockhash("confirmed"); tx.recentBlockhash = latest.blockhash; tx.sign(payer);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const conf = await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
  if (conf.value.err) throw new Error(JSON.stringify(conf.value.err));
  return sig;
}
async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const payer = loadKeypair(PAYER_KEYPAIR);
  const finalEnds = BigInt(Math.floor(new Date(FINAL_MATCH_ENDS_AT).getTime() / 1000));
  if (finalEnds <= BigInt(Math.floor(Date.now() / 1000))) throw new Error("FINAL_MATCH_ENDS_AT must be in the future");
  const clubTreasury = new PublicKey(process.env.TREASURY_PUBKEY || payer.publicKey.toBase58());
  const randomnessProvider = new PublicKey(process.env.RANDOMNESS_PROVIDER_PUBKEY || payer.publicKey.toBase58());
  const tournament = tournamentPda(payer.publicKey, finalEnds);
  const existing = await connection.getAccountInfo(tournament, "confirmed");
  if (existing) {
    console.log(JSON.stringify({ ok: true, existed: true, tournament: tournament.toBase58(), authority: payer.publicKey.toBase58(), clubTreasury: clubTreasury.toBase58(), randomnessProvider: randomnessProvider.toBase58(), finalMatchEndsAt: FINAL_MATCH_ENDS_AT }, null, 2));
    return;
  }
  const ix = new TransactionInstruction({ programId: PROGRAM_ID, keys: [
    { pubkey: payer.publicKey, isSigner: true, isWritable: true },
    { pubkey: clubTreasury, isSigner: false, isWritable: false },
    { pubkey: tournament, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], data: Buffer.concat([CREATE_DISC, i64(finalEnds), randomnessProvider.toBuffer()]) });
  const signature = await send(connection, payer, ix);
  console.log(JSON.stringify({ ok: true, existed: false, signature, tournament: tournament.toBase58(), authority: payer.publicKey.toBase58(), clubTreasury: clubTreasury.toBase58(), randomnessProvider: randomnessProvider.toBase58(), finalMatchEndsAt: FINAL_MATCH_ENDS_AT }, null, 2));
}
main().catch((err) => { console.error(err); process.exit(1); });
