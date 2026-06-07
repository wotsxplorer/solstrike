import bs58 from "bs58";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { buildSolanaSignInMessage } from "./siwe-message";

export { buildSolanaSignInMessage, buildSiweMessage } from "./siwe-message";

export async function verifySolanaSignIn(
  address: string,
  nonce: string,
  signature: string,
): Promise<boolean> {
  try {
    const pubkey = new PublicKey(address);
    const message = new TextEncoder().encode(buildSolanaSignInMessage(address, nonce));
    const sig = bs58.decode(signature);
    return nacl.sign.detached.verify(message, sig, pubkey.toBytes());
  } catch {
    return false;
  }
}

// Back-compat import name while the app migration is in progress.
export const verifySiwe = verifySolanaSignIn;
