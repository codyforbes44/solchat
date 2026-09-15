import { createServerFn } from "@tanstack/react-start";

import { SOLCHAT_TOKEN } from "@/lib/token";

/** pump.fun mints a fixed one-billion supply; anything missing has been burned. */
export const SOLCHAT_LAUNCH_SUPPLY = 1_000_000_000;

export type TokenSupplySnapshot = {
  date: string;
  totalSupply: number;
  circulatingSupply: number;
  burnedSupply: number;
  holders: number;
  priceUsd: number | null;
  marketCapUsd: number | null;
};

export type TokenStats = {
  fetchedAt: string;
  mint: string;
  decimals: number;
  launchSupply: number;
  totalSupply: number | null;
  burnedSupply: number | null;
  holders: number | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  topHolders: Array<{ tokenAccount: string; amount: number; sharePercent: number | null }>;
  history: TokenSupplySnapshot[];
};

/** Live supply, holders and price for $SOLCHAT, plus the recorded daily history. */
export const getTokenStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<TokenStats> => {
    const { rpc } = await import("@/lib/quicknode.server");

    const supply = await rpc<{ value: { uiAmount: number | null; decimals: number } }>(
      "getTokenSupply",
      [SOLCHAT_TOKEN.mint],
    ).catch(() => null);

    const [largest, holderCount, price, history] = await Promise.all([
      rpc<{ value: Array<{ address: string; uiAmount: number | null }> }>(
        "getTokenLargestAccounts",
        [SOLCHAT_TOKEN.mint],
      ).catch(() => ({ value: [] as Array<{ address: string; uiAmount: number | null }> })),
      rpc<Array<unknown>>("getProgramAccounts", [
        "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        {
          encoding: "base64",
          dataSlice: { offset: 0, length: 0 },
          filters: [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: SOLCHAT_TOKEN.mint } }],
        },
      ])
        .then((accounts) => accounts.length)
        .catch(() => null),
      fetch(`https://lite-api.jup.ag/price/v3?ids=${SOLCHAT_TOKEN.mint}`, {
        headers: { accept: "application/json" },
        cache: "no-store",
      })
        .then((response) =>
          response.ok
            ? (response.json() as Promise<Record<string, { usdPrice?: number } | undefined>>)
            : ({} as Record<string, { usdPrice?: number } | undefined>),
        )
        .catch(() => ({}) as Record<string, { usdPrice?: number } | undefined>),
      readHistory(),
    ]);

    const totalSupply = supply?.value.uiAmount ?? null;
    const priceUsd = price[SOLCHAT_TOKEN.mint]?.usdPrice ?? null;

    return {
      fetchedAt: new Date().toISOString(),
      mint: SOLCHAT_TOKEN.mint,
      decimals: supply?.value.decimals ?? 6,
      launchSupply: SOLCHAT_LAUNCH_SUPPLY,
      totalSupply,
      burnedSupply:
        totalSupply === null ? null : Math.max(0, SOLCHAT_LAUNCH_SUPPLY - totalSupply),
      holders: holderCount,
      priceUsd,
      marketCapUsd: totalSupply !== null && priceUsd !== null ? totalSupply * priceUsd : null,
      topHolders: largest.value.slice(0, 8).map((holder) => ({
        tokenAccount: holder.address,
        amount: holder.uiAmount ?? 0,
        sharePercent:
          totalSupply && totalSupply > 0
            ? Math.round(((holder.uiAmount ?? 0) / totalSupply) * 10_000) / 100
            : null,
      })),
      history,
    };
  },
);

/** Daily snapshots are public data, so they're read with the publishable key. */
async function readHistory(): Promise<TokenSupplySnapshot[]> {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const url = process.env["SUPABASE_URL"]!;
    if (!key || !url) return [];
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const { data } = await client
      .from("token_supply_snapshots")
      .select(
        "captured_on, total_supply, circulating_supply, burned_supply, holders, price_usd, market_cap_usd",
      )
      .order("captured_on", { ascending: true })
      .limit(180);
    return (data ?? []).map((row) => ({
      date: row.captured_on as string,
      totalSupply: Number(row.total_supply ?? 0),
      circulatingSupply: Number(row.circulating_supply ?? 0),
      burnedSupply: Number(row.burned_supply ?? 0),
      holders: Number(row.holders ?? 0),
      priceUsd: row.price_usd === null ? null : Number(row.price_usd),
      marketCapUsd: row.market_cap_usd === null ? null : Number(row.market_cap_usd),
    }));
  } catch {
    return [];
  }
}
