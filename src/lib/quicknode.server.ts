/**
 * Thin Solana JSON-RPC client pointed at the project's QuickNode endpoint.
 *
 * QuickNode also offers Yellowstone gRPC streaming, but the app's serverless
 * runtime cannot hold long-lived gRPC/HTTP2 streams, so live reads go over the
 * endpoint's HTTPS JSON-RPC interface (same credential, same node).
 */

export class QuickNodeError extends Error {}

function endpoint() {
  const url = process.env["QUICKNODE_SOLANA_RPC_URL"];
  if (!url) throw new QuickNodeError("QuickNode endpoint is not configured.");
  return url;
}

let requestId = 0;

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(endpoint(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++requestId, method, params }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new QuickNodeError(
      `QuickNode returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    );
  }

  const payload = (await response.json()) as { result?: T; error?: { message?: string } };
  if (payload.error) {
    throw new QuickNodeError(payload.error.message ?? "QuickNode RPC error");
  }
  return payload.result as T;
}

const LAMPORTS = 1_000_000_000;

export const lamportsToSol = (lamports: number) =>
  Math.round((lamports / LAMPORTS) * 1_000_000) / 1_000_000;

export function isLikelyAddress(value: string) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value.trim());
}

export async function getNetworkPulse() {
  const [slot, epoch, samples, supply, version] = await Promise.all([
    rpc<number>("getSlot"),
    rpc<{
      epoch: number;
      slotIndex: number;
      slotsInEpoch: number;
      absoluteSlot: number;
      blockHeight?: number;
    }>("getEpochInfo"),
    rpc<Array<{ numSlots: number; numTransactions: number; samplePeriodSecs: number }>>(
      "getRecentPerformanceSamples",
      [3],
    ),
    rpc<{ value: { total: number; circulating: number; nonCirculating: number } }>("getSupply", [
      { excludeNonCirculatingAccountsList: true },
    ]),
    rpc<{ "solana-core": string }>("getVersion"),
  ]);

  const sample = samples[0];
  return {
    slot,
    blockHeight: epoch.blockHeight ?? null,
    epoch: epoch.epoch,
    epochProgressPercent: Math.round((epoch.slotIndex / epoch.slotsInEpoch) * 1000) / 10,
    slotsRemainingInEpoch: epoch.slotsInEpoch - epoch.slotIndex,
    transactionsPerSecond: sample
      ? Math.round(sample.numTransactions / sample.samplePeriodSecs)
      : null,
    slotsPerSecond: sample
      ? Math.round((sample.numSlots / sample.samplePeriodSecs) * 100) / 100
      : null,
    circulatingSupplySol: lamportsToSol(supply.value.circulating),
    totalSupplySol: lamportsToSol(supply.value.total),
    coreVersion: version["solana-core"],
  };
}

export async function getAccountOverview(address: string) {
  const [balance, info] = await Promise.all([
    rpc<{ value: number }>("getBalance", [address]),
    rpc<{
      value: null | {
        owner: string;
        executable: boolean;
        rentEpoch: number | string;
        space?: number;
        data?: unknown;
      };
    }>("getAccountInfo", [address, { encoding: "jsonParsed" }]),
  ]);

  const account = info.value;
  const parsed =
    account && typeof account.data === "object" && account.data !== null
      ? ((account.data as { parsed?: { type?: string; info?: unknown } }).parsed ?? null)
      : null;

  return {
    address,
    exists: account !== null,
    balanceSol: lamportsToSol(balance.value),
    balanceLamports: balance.value,
    programOwner: account?.owner ?? null,
    isProgram: account?.executable ?? false,
    dataSizeBytes: account?.space ?? null,
    accountType: parsed?.type ?? null,
    parsedInfo: parsed?.info ?? null,
  };
}

export async function getRecentActivity(address: string, limit = 10) {
  const signatures = await rpc<
    Array<{
      signature: string;
      slot: number;
      blockTime: number | null;
      err: unknown;
      memo: string | null;
    }>
  >("getSignaturesForAddress", [address, { limit: Math.min(Math.max(limit, 1), 25) }]);

  return signatures.map((entry) => ({
    signature: entry.signature,
    slot: entry.slot,
    time: entry.blockTime ? new Date(entry.blockTime * 1000).toISOString() : null,
    failed: entry.err !== null,
    memo: entry.memo,
  }));
}

export async function getTransactionSummary(signature: string) {
  const tx = await rpc<{
    slot: number;
    blockTime: number | null;
    meta: {
      err: unknown;
      fee: number;
      preBalances: number[];
      postBalances: number[];
      logMessages?: string[];
    } | null;
    transaction: { message: { accountKeys: Array<{ pubkey: string; signer: boolean }> } };
  } | null>("getTransaction", [
    signature,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
  ]);

  if (!tx) return { signature, found: false as const };

  const keys = tx.transaction.message.accountKeys.map((key) => key.pubkey);
  const changes = keys
    .map((pubkey, index) => ({
      account: pubkey,
      changeSol: lamportsToSol(
        (tx.meta?.postBalances[index] ?? 0) - (tx.meta?.preBalances[index] ?? 0),
      ),
    }))
    .filter((change) => change.changeSol !== 0)
    .slice(0, 8);

  return {
    signature,
    found: true as const,
    slot: tx.slot,
    time: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
    failed: (tx.meta?.err ?? null) !== null,
    feeSol: lamportsToSol(tx.meta?.fee ?? 0),
    accountCount: keys.length,
    balanceChanges: changes,
    logs: (tx.meta?.logMessages ?? []).slice(0, 12),
  };
}

export async function getTokenOverview(mint: string) {
  const [supply, holders] = await Promise.all([
    rpc<{ value: { amount: string; decimals: number; uiAmount: number | null } }>("getTokenSupply", [
      mint,
    ]),
    rpc<{ value: Array<{ address: string; uiAmount: number | null }> }>("getTokenLargestAccounts", [
      mint,
    ]).catch(() => ({ value: [] })),
  ]);

  return {
    mint,
    decimals: supply.value.decimals,
    supply: supply.value.uiAmount,
    topHolders: holders.value.slice(0, 10).map((holder) => ({
      tokenAccount: holder.address,
      amount: holder.uiAmount,
    })),
  };
}

export async function getTokenHoldings(owner: string) {
  const accounts = await rpc<{
    value: Array<{
      account: {
        data: {
          parsed: {
            info: {
              mint: string;
              tokenAmount: { uiAmount: number | null; decimals: number };
            };
          };
        };
      };
    }>;
  }>("getTokenAccountsByOwner", [
    owner,
    { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
    { encoding: "jsonParsed" },
  ]);

  return accounts.value
    .map((entry) => entry.account.data.parsed.info)
    .filter((info) => (info.tokenAmount.uiAmount ?? 0) > 0)
    .sort((a, b) => (b.tokenAmount.uiAmount ?? 0) - (a.tokenAmount.uiAmount ?? 0))
    .slice(0, 20)
    .map((info) => ({
      mint: info.mint,
      amount: info.tokenAmount.uiAmount,
      decimals: info.tokenAmount.decimals,
    }));
}

export async function getPriorityFeeSnapshot() {
  const fees = await rpc<Array<{ slot: number; prioritizationFee: number }>>(
    "getRecentPrioritizationFees",
    [[]],
  );
  const values = fees.map((fee) => fee.prioritizationFee).sort((a, b) => a - b);
  if (values.length === 0) return { samples: 0 };

  const percentile = (p: number) => values[Math.min(values.length - 1, Math.floor(values.length * p))];
  return {
    samples: values.length,
    minMicroLamports: values[0],
    medianMicroLamports: percentile(0.5),
    p90MicroLamports: percentile(0.9),
    maxMicroLamports: values[values.length - 1],
  };
}
