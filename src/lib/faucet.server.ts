/**
 * Mainnet faucet: sends small amounts of *real* SOL from a treasury wallet the
 * project owner funds. Every payout spends actual money, so the limits here are
 * deliberately tight and enforced again in the database.
 */

const LAMPORTS = 1_000_000_000;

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

async function loadTreasury() {
  const secret = process.env["FAUCET_TREASURY_SECRET_KEY"];
  if (!secret) {
    throw new FaucetUnavailableError("The faucet wallet is not configured yet.");
  }
  const [{ Keypair }, bs58] = await Promise.all([import("@solana/web3.js"), import("bs58")]);
  const raw = secret.trim();

  let bytes: Uint8Array;
  if (raw.startsWith("[")) {
    bytes = Uint8Array.from(JSON.parse(raw) as number[]);
  } else {
    bytes = bs58.default.decode(raw);
  }

  try {
    return Keypair.fromSecretKey(bytes);
  } catch {
    throw new FaucetUnavailableError("The faucet wallet key could not be read.");
  }
}

async function connection() {
  const { Connection } = await import("@solana/web3.js");
  return new Connection(rpcEndpoint(), "confirmed");
}

/** Treasury address and balance, for status display and pre-flight checks. */
export async function getTreasuryState() {
  const treasury = await loadTreasury();
  const conn = await connection();
  const lamports = await conn.getBalance(treasury.publicKey, "confirmed");
  return {
    address: treasury.publicKey.toBase58(),
    balanceSol: lamports / LAMPORTS,
  };
}

/** Sends FAUCET_SOL of real SOL from the treasury to `address`. */
export async function sendFaucetSol(address: string) {
  const { PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } =
    await import("@solana/web3.js");

  const treasury = await loadTreasury();
  const conn = await connection();

  const balance = await conn.getBalance(treasury.publicKey, "confirmed");
  const needed = Math.round((FAUCET_SOL + FAUCET_RESERVE_SOL) * LAMPORTS);
  if (balance < needed) {
    throw new FaucetUnavailableError("The faucet wallet is empty right now.");
  }

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: treasury.publicKey,
      toPubkey: new PublicKey(address),
      lamports: Math.round(FAUCET_SOL * LAMPORTS),
    }),
  );

  const signature = await sendAndConfirmTransaction(conn, transaction, [treasury], {
    commitment: "confirmed",
    maxRetries: 3,
  });

  const remaining = await conn.getBalance(treasury.publicKey, "confirmed").catch(() => null);

  return {
    signature,
    amountSol: FAUCET_SOL,
    treasuryBalanceSol: remaining === null ? null : remaining / LAMPORTS,
  };
}

/** Recipient balance after a payout, so visitors can watch it land. */
export async function getMainnetBalance(address: string) {
  const { PublicKey } = await import("@solana/web3.js");
  const conn = await connection();
  const lamports = await conn.getBalance(new PublicKey(address), "confirmed");
  return lamports / LAMPORTS;
}
