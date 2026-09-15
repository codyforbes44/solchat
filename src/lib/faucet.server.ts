/**
 * Mainnet faucet: sends small amounts of *real* SOL from a treasury wallet the
 * project owner funds. Every payout spends actual money, so the limits here are
 * deliberately tight and enforced again in the database.
 *
 * Transactions are built and signed by hand (bs58 + tweetnacl) because the
 * official Solana web3 SDK pulls in a websocket stack the serverless runtime
 * cannot bundle.
 */

const LAMPORTS = 1_000_000_000;
const SYSTEM_PROGRAM = "11111111111111111111111111111111";

/** Real SOL sent per successful claim. */
export const FAUCET_SOL = 0.01;
/** Treasury balance that must remain after a payout (rent + fees headroom). */
export const FAUCET_RESERVE_SOL = 0.02;
/** Total real SOL the faucet may hand out in a rolling 24 hours. */
export const FAUCET_DAILY_CAP_SOL = 0.5;

export class FaucetUnavailableError extends Error {}

function rpcEndpoint() {
  const url = process.env["QUICKNODE_SOLANA_RPC_URL"] || process.env["SOLANA_RPC_URL"];
  if (!url) throw new FaucetUnavailableError("No Solana RPC endpoint configured.");
  return url;
}

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(rpcEndpoint(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Solana RPC responded ${response.status}`);
  const payload = (await response.json()) as { result?: T; error?: { message?: string } };
  if (payload.error) throw new Error(payload.error.message ?? "Solana RPC error");
  return payload.result as T;
}

export type Treasury = { publicKey: Uint8Array; address: string; secretKey: Uint8Array };

export async function loadTreasury(): Promise<Treasury> {
  const secret = process.env["FAUCET_TREASURY_SECRET_KEY"];
  if (!secret) {
    throw new FaucetUnavailableError("The faucet wallet is not configured yet.");
  }

  const [bs58, nacl] = await Promise.all([import("bs58"), import("tweetnacl")]);
  const raw = secret.trim();

  let bytes: Uint8Array;
  try {
    bytes = raw.startsWith("[")
      ? Uint8Array.from(JSON.parse(raw) as number[])
      : bs58.default.decode(raw);
  } catch {
    throw new FaucetUnavailableError("The faucet wallet key could not be read.");
  }

  let pair;
  try {
    if (bytes.length === 64) {
      pair = nacl.default.sign.keyPair.fromSecretKey(bytes);
    } else if (bytes.length === 32) {
      pair = nacl.default.sign.keyPair.fromSeed(bytes);
    } else {
      throw new Error("bad length");
    }
  } catch {
    throw new FaucetUnavailableError("The faucet wallet key could not be read.");
  }

  return {
    publicKey: pair.publicKey,
    secretKey: pair.secretKey,
    address: bs58.default.encode(pair.publicKey),
  };
}

/** Solana's compact-u16 (shortvec) length prefix. */
export function shortVec(length: number): number[] {
  const out: number[] = [];
  let value = length;
  for (;;) {
    if (value < 0x80) {
      out.push(value);
      return out;
    }
    out.push((value & 0x7f) | 0x80);
    value >>= 7;
  }
}

export function u64le(value: bigint): number[] {
  const out: number[] = [];
  let rest = value;
  for (let i = 0; i < 8; i += 1) {
    out.push(Number(rest & 0xffn));
    rest >>= 8n;
  }
  return out;
}

export function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Serializes a single-instruction SOL transfer message. */
function buildTransferMessage(
  from: Uint8Array,
  to: Uint8Array,
  systemProgram: Uint8Array,
  blockhash: Uint8Array,
  lamports: number,
) {
  const data = [2, 0, 0, 0, ...u64le(BigInt(lamports))]; // SystemInstruction::Transfer
  const bytes = [
    1, // required signatures
    0, // read-only signed accounts
    1, // read-only unsigned accounts (system program)
    ...shortVec(3),
    ...from,
    ...to,
    ...systemProgram,
    ...blockhash,
    ...shortVec(1),
    2, // program id index
    ...shortVec(2),
    0,
    1,
    ...shortVec(data.length),
    ...data,
  ];
  return Uint8Array.from(bytes);
}

async function balanceOf(address: string) {
  const result = await rpc<{ value: number }>("getBalance", [address, { commitment: "confirmed" }]);
  return result.value / LAMPORTS;
}

/** Treasury address and balance, for status display and pre-flight checks. */
export async function getTreasuryState() {
  const treasury = await loadTreasury();
  return { address: treasury.address, balanceSol: await balanceOf(treasury.address) };
}

/** Sends FAUCET_SOL of real SOL from the treasury to `address`. */
export async function sendFaucetSol(address: string) {
  const [bs58, nacl] = await Promise.all([import("bs58"), import("tweetnacl")]);
  const treasury = await loadTreasury();

  const balance = await balanceOf(treasury.address);
  if (balance < FAUCET_SOL + FAUCET_RESERVE_SOL) {
    throw new FaucetUnavailableError("The faucet wallet is empty right now.");
  }

  const recipient = bs58.default.decode(address);
  if (recipient.length !== 32) throw new Error("Invalid recipient address.");

  const { value } = await rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [
    { commitment: "finalized" },
  ]);

  const message = buildTransferMessage(
    treasury.publicKey,
    recipient,
    bs58.default.decode(SYSTEM_PROGRAM),
    bs58.default.decode(value.blockhash),
    Math.round(FAUCET_SOL * LAMPORTS),
  );

  const signature = nacl.default.sign.detached(message, treasury.secretKey);
  const transaction = Uint8Array.from([...shortVec(1), ...signature, ...message]);

  const txSignature = await rpc<string>("sendTransaction", [
    toBase64(transaction),
    { encoding: "base64", preflightCommitment: "confirmed", maxRetries: 3 },
  ]);

  // Wait briefly for confirmation so the explorer link works immediately.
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

  const remaining = await balanceOf(treasury.address).catch(() => null);

  return { signature: txSignature, amountSol: FAUCET_SOL, treasuryBalanceSol: remaining };
}

/** Recipient balance after a payout, so visitors can watch it land. */
export async function getMainnetBalance(address: string) {
  return balanceOf(address);
}
