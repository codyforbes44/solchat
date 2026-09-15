/**
 * $SOLCHAT drip: sends real tokens from the project's faucet wallet.
 *
 * Transactions are hand-built (bs58 + tweetnacl) because the Solana SDKs can't
 * be bundled for the serverless runtime. That includes deriving the associated
 * token accounts and creating the recipient's if it doesn't exist yet.
 */

import { loadTreasury, rpc, shortVec, toBase64, u64le } from "./faucet.server";
import { SOLCHAT_TOKEN } from "./token";

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const ATA_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const SYSTEM_PROGRAM = "11111111111111111111111111111111";

/** Tokens handed out per successful claim. */
export const FAUCET_TOKEN_AMOUNT = 1_000;
/** Tokens the faucet may hand out in a rolling 24 hours. */
export const FAUCET_TOKEN_DAILY_CAP = 25_000;

export class TokenFaucetUnavailableError extends Error {}

const P = (1n << 255n) - 19n;

function modPow(base: bigint, exponent: bigint, modulus: bigint) {
  let result = 1n;
  let b = base % modulus;
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus;
    b = (b * b) % modulus;
    e >>= 1n;
  }
  return result;
}

/** True when the 32 bytes decode to a real ed25519 point (so not a valid PDA). */
function isOnCurve(bytes: Uint8Array) {
  let value = 0n;
  for (let i = 31; i >= 0; i -= 1) value = (value << 8n) | BigInt(bytes[i]!);
  const y = value & ((1n << 255n) - 1n);
  if (y >= P) return false;
  const d = (P - 121665n) * modPow(121666n, P - 2n, P) % P;
  const yy = (y * y) % P;
  const u = (yy - 1n + P) % P;
  const v = (d * yy + 1n) % P;
  const x2 = (u * modPow(v, P - 2n, P)) % P;
  if (x2 === 0n) return true;
  return modPow(x2, (P - 1n) / 2n, P) === 1n;
}

async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return new Uint8Array(digest);
}

const PDA_MARKER = new TextEncoder().encode("ProgramDerivedAddress");

/** Associated-token-account address for `owner` holding `mint`. */
async function associatedTokenAddress(owner: Uint8Array, mint: Uint8Array, program: Uint8Array) {
  for (let bump = 255; bump >= 0; bump -= 1) {
    const seed = Uint8Array.from([
      ...owner,
      ...program,
      ...mint,
      bump,
      ...Array.from(ATA_PROGRAM_BYTES),
      ...PDA_MARKER,
    ]);
    const candidate = await sha256(seed);
    if (!isOnCurve(candidate)) return candidate;
  }
  throw new TokenFaucetUnavailableError("Could not work out the token account address.");
}

let ATA_PROGRAM_BYTES: Uint8Array<ArrayBufferLike> = new Uint8Array();

type Account = { key: Uint8Array; signer: boolean; writable: boolean };
type Instruction = { programId: Uint8Array; keys: Account[]; data: number[] };

function base58Key(bytes: Uint8Array, encode: (input: Uint8Array) => string) {
  return encode(bytes);
}

/** Serializes a legacy Solana message from any set of instructions. */
function buildMessage(feePayer: Uint8Array, blockhash: Uint8Array, instructions: Instruction[], encode: (input: Uint8Array) => string) {
  const map = new Map<string, Account>();
  const add = (account: Account) => {
    const id = base58Key(account.key, encode);
    const existing = map.get(id);
    if (existing) {
      existing.signer = existing.signer || account.signer;
      existing.writable = existing.writable || account.writable;
      return;
    }
    map.set(id, { ...account });
  };

  add({ key: feePayer, signer: true, writable: true });
  for (const instruction of instructions) {
    for (const key of instruction.keys) add(key);
    add({ key: instruction.programId, signer: false, writable: false });
  }

  const all = [...map.values()];
  const rank = (account: Account) =>
    account.signer && account.writable
      ? 0
      : account.signer
        ? 1
        : account.writable
          ? 2
          : 3;
  const payerId = base58Key(feePayer, encode);
  const ordered = all.sort((a, b) => {
    if (base58Key(a.key, encode) === payerId) return -1;
    if (base58Key(b.key, encode) === payerId) return 1;
    return rank(a) - rank(b);
  });

  const indexOf = (key: Uint8Array) =>
    ordered.findIndex((account) => base58Key(account.key, encode) === base58Key(key, encode));

  const signers = ordered.filter((account) => account.signer);
  const readonlySigned = signers.filter((account) => !account.writable).length;
  const readonlyUnsigned = ordered.filter(
    (account) => !account.signer && !account.writable,
  ).length;

  const bytes: number[] = [
    signers.length,
    readonlySigned,
    readonlyUnsigned,
    ...shortVec(ordered.length),
  ];
  for (const account of ordered) bytes.push(...account.key);
  bytes.push(...blockhash);
  bytes.push(...shortVec(instructions.length));
  for (const instruction of instructions) {
    bytes.push(indexOf(instruction.programId));
    bytes.push(...shortVec(instruction.keys.length));
    for (const key of instruction.keys) bytes.push(indexOf(key.key));
    bytes.push(...shortVec(instruction.data.length));
    bytes.push(...instruction.data);
  }
  return Uint8Array.from(bytes);
}

async function tokenBalance(account: string) {
  const result = await rpc<{ value: { uiAmount: number | null; decimals: number } }>(
    "getTokenAccountBalance",
    [account, { commitment: "confirmed" }],
  ).catch(() => null);
  return result ? { amount: result.value.uiAmount ?? 0, decimals: result.value.decimals } : null;
}

/** Faucet wallet address, its token account and how many tokens are left. */
export async function getTokenTreasuryState() {
  const bs58 = (await import("bs58")).default;
  const treasury = await loadTreasury();
  ATA_PROGRAM_BYTES = bs58.decode(ATA_PROGRAM);
  const mint = bs58.decode(SOLCHAT_TOKEN.mint);
  const ata = await associatedTokenAddress(
    treasury.publicKey,
    mint,
    bs58.decode(TOKEN_PROGRAM),
  );
  const address = bs58.encode(ata);
  const balance = await tokenBalance(address);
  const supply = await rpc<{ value: { decimals: number } }>("getTokenSupply", [
    SOLCHAT_TOKEN.mint,
  ]).catch(() => ({ value: { decimals: 6 } }));

  return {
    walletAddress: treasury.address,
    tokenAccount: address,
    tokenBalance: balance?.amount ?? 0,
    decimals: balance?.decimals ?? supply.value.decimals,
  };
}

/** Sends FAUCET_TOKEN_AMOUNT of $SOLCHAT from the faucet wallet to `address`. */
export async function sendFaucetTokens(address: string) {
  const [bs58Module, naclModule] = await Promise.all([import("bs58"), import("tweetnacl")]);
  const bs58 = bs58Module.default;
  const nacl = naclModule.default;

  const treasury = await loadTreasury();
  ATA_PROGRAM_BYTES = bs58.decode(ATA_PROGRAM);

  const recipient = bs58.decode(address);
  if (recipient.length !== 32) throw new Error("Invalid recipient address.");

  const mint = bs58.decode(SOLCHAT_TOKEN.mint);
  const tokenProgram = bs58.decode(TOKEN_PROGRAM);
  const sourceAta = await associatedTokenAddress(treasury.publicKey, mint, tokenProgram);
  const destinationAta = await associatedTokenAddress(recipient, mint, tokenProgram);

  const source = await tokenBalance(bs58.encode(sourceAta));
  if (!source || source.amount < FAUCET_TOKEN_AMOUNT) {
    throw new TokenFaucetUnavailableError(
      `The ${SOLCHAT_TOKEN.symbol} faucet is empty right now.`,
    );
  }

  const solBalance = await rpc<{ value: number }>("getBalance", [treasury.address]);
  if (solBalance.value < 5_000_000) {
    throw new TokenFaucetUnavailableError(
      "The faucet wallet needs a little SOL to cover network fees.",
    );
  }

  const rawAmount = BigInt(Math.round(FAUCET_TOKEN_AMOUNT * 10 ** source.decimals));

  const instructions: Instruction[] = [
    {
      programId: ATA_PROGRAM_BYTES,
      keys: [
        { key: treasury.publicKey, signer: true, writable: true },
        { key: destinationAta, signer: false, writable: true },
        { key: recipient, signer: false, writable: false },
        { key: mint, signer: false, writable: false },
        { key: bs58.decode(SYSTEM_PROGRAM), signer: false, writable: false },
        { key: tokenProgram, signer: false, writable: false },
      ],
      data: [1], // CreateIdempotent
    },
    {
      programId: tokenProgram,
      keys: [
        { key: sourceAta, signer: false, writable: true },
        { key: mint, signer: false, writable: false },
        { key: destinationAta, signer: false, writable: true },
        { key: treasury.publicKey, signer: true, writable: false },
      ],
      data: [12, ...u64le(rawAmount), source.decimals], // TransferChecked
    },
  ];

  const { value } = await rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [
    { commitment: "finalized" },
  ]);

  const message = buildMessage(
    treasury.publicKey,
    bs58.decode(value.blockhash),
    instructions,
    (input) => bs58.encode(input),
  );
  const signature = nacl.sign.detached(message, treasury.secretKey);
  const transaction = Uint8Array.from([...shortVec(1), ...signature, ...message]);

  const txSignature = await rpc<string>("sendTransaction", [
    toBase64(transaction),
    { encoding: "base64", preflightCommitment: "confirmed", maxRetries: 3 },
  ]);

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const statuses = await rpc<{
      value: ({ confirmationStatus?: string; err?: unknown } | null)[];
    }>("getSignatureStatuses", [[txSignature], { searchTransactionHistory: false }]).catch(
      () => null,
    );
    const status = statuses?.value?.[0];
    if (status?.err) throw new Error("The transfer was rejected by the network.");
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 750));
  }

  return { signature: txSignature, amountTokens: FAUCET_TOKEN_AMOUNT };
}
