/**
 * Browser-only transaction helpers. Import this lazily (inside an event
 * handler) so the Solana libraries never load during server rendering.
 */
import {
  ComputeBudgetProgram,
  PublicKey,
  Transaction,
  TransactionInstruction,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";

import { getInjectedWallet } from "./solanaWallet";
import { SOLCHAT_TOKEN } from "./token";

type Signable = Transaction | VersionedTransaction;

type SendingWallet = {
  connect: (options?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  signAndSendTransaction?: (transaction: Signable) => Promise<{ signature: string }>;
};

async function connectedProvider() {
  const wallet = getInjectedWallet();
  if (!wallet) {
    throw new Error("No Solana wallet detected. Install Phantom, Solflare or Backpack, then try again.");
  }
  const provider = wallet.provider as unknown as SendingWallet;
  const { publicKey } = await provider.connect();
  if (typeof provider.signAndSendTransaction !== "function") {
    throw new Error(`${wallet.name} cannot submit transactions from a website. Try Phantom or Solflare.`);
  }
  return { provider, address: publicKey.toString(), name: wallet.name };
}

/** Signs and submits a base64 transaction built server-side (Jupiter swaps). */
export async function submitBase64Transaction(base64: string) {
  const { provider, address } = await connectedProvider();
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const transaction = VersionedTransaction.deserialize(bytes);
  const { signature } = await provider.signAndSendTransaction!(transaction);
  return { signature, address };
}

/** Builds, signs and submits a $SOLCHAT transfer to another member's wallet. */
export async function sendSolchatTransfer(input: {
  recipient: string;
  amount: number;
  decimals: number;
  blockhash: string;
  lastValidBlockHeight: number;
}) {
  const { provider, address } = await connectedProvider();
  const owner = new PublicKey(address);
  const recipient = new PublicKey(input.recipient);
  const mint = new PublicKey(SOLCHAT_TOKEN.mint);

  const sourceAta = getAssociatedTokenAddressSync(mint, owner);
  const destinationAta = getAssociatedTokenAddressSync(mint, recipient);
  const rawAmount = BigInt(Math.round(input.amount * 10 ** input.decimals));
  if (rawAmount <= 0n) throw new Error("Enter an amount greater than zero.");

  const transaction = new Transaction({
    feePayer: owner,
    blockhash: input.blockhash,
    lastValidBlockHeight: input.lastValidBlockHeight,
  }).add(
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 20_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, destinationAta, recipient, mint),
    createTransferCheckedInstruction(sourceAta, mint, destinationAta, owner, rawAmount, input.decimals),
  );

  const { signature } = await provider.signAndSendTransaction!(transaction);
  return { signature, address };
}

const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

/** Writes a message permanently to Solana as a memo transaction. */
export async function postOnChainMemo(input: {
  text: string;
  blockhash: string;
  lastValidBlockHeight: number;
}) {
  const { provider, address } = await connectedProvider();
  const owner = new PublicKey(address);
  const payload = new TextEncoder().encode(input.text.slice(0, 500));

  const transaction = new Transaction({
    feePayer: owner,
    blockhash: input.blockhash,
    lastValidBlockHeight: input.lastValidBlockHeight,
  }).add(
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 20_000 }),
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: owner, isSigner: true, isWritable: false }],
      data: Buffer.from(payload),
    }),
  );

  const { signature } = await provider.signAndSendTransaction!(transaction);
  return { signature, address };
}
