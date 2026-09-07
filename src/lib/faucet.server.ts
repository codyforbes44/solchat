/**
 * Devnet faucet: hands out small amounts of Solana *test* SOL so visitors can
 * watch balances and transactions move without spending anything real.
 *
 * Devnet only — mainnet SOL has real value and cannot be given away by the app.
 */

const DEVNET_RPC = "https://api.devnet.solana.com";
export const FAUCET_SOL = 0.1;
const LAMPORTS = 1_000_000_000;

const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 2;
const MAX_TRACKED = 5000;

const hits = new Map<string, number[]>();

/** True when this key is still within its allowance; records the hit. */
export function takeFaucetSlot(key: string): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS);

  if (recent.length >= MAX_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    return { allowed: false, retryAfterMs: WINDOW_MS - (now - oldest) };
  }

  recent.push(now);
  hits.set(key, recent);

  if (hits.size > MAX_TRACKED) {
    for (const [entry, times] of hits) {
      if (times.every((at) => now - at >= WINDOW_MS)) hits.delete(entry);
      if (hits.size <= MAX_TRACKED) break;
    }
  }

  return { allowed: true, retryAfterMs: 0 };
}

async function devnetRpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(DEVNET_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Devnet responded ${response.status}`);
  }
  const payload = (await response.json()) as { result?: T; error?: { message?: string } };
  if (payload.error) throw new Error(payload.error.message ?? "Devnet RPC error");
  return payload.result as T;
}

export async function requestDevnetAirdrop(address: string) {
  const signature = await devnetRpc<string>("requestAirdrop", [
    address,
    Math.round(FAUCET_SOL * LAMPORTS),
  ]);
  const balance = await devnetRpc<{ value: number }>("getBalance", [address]).catch(() => null);
  return {
    signature,
    amountSol: FAUCET_SOL,
    balanceSol: balance ? balance.value / LAMPORTS : null,
  };
}

export async function getDevnetBalance(address: string) {
  const balance = await devnetRpc<{ value: number }>("getBalance", [address]);
  return balance.value / LAMPORTS;
}
