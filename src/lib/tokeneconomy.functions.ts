import { createServerFn } from "@tanstack/react-start";

import { SOLCHAT_TOKEN } from "@/lib/token";
import { SOLCHAT_LAUNCH_SUPPLY } from "@/lib/tokenstats.functions";

export type EconomyDay = {
  date: string;
  totalSupply: number;
  circulatingSupply: number;
  burnedSupply: number;
  minted: number;
  burned: number;
  holders: number;
};

export type TokenEconomy = {
  fetchedAt: string;
  mint: string;
  launchSupply: number;
  totalSupply: number | null;
  /** Supply minus tokens held in the project's faucet wallet. */
  circulatingSupply: number | null;
  treasuryHeld: number | null;
  burnedTotal: number | null;
  holders: number | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  /** Average burn per day over the recorded readings, and the latest day's burn. */
  burnPerDay: number | null;
  burnLast24h: number | null;
  mintPerDay: number;
  days: EconomyDay[];
};

/** Supply, circulation and daily mint/burn rates for the token economy dashboard. */
export const getTokenEconomy = createServerFn({ method: "GET" }).handler(
  async (): Promise<TokenEconomy> => {
    const { rpc } = await import("@/lib/quicknode.server");

    const [supply, holders, price, treasury, history] = await Promise.all([
      rpc<{ value: { uiAmount: number | null } }>("getTokenSupply", [SOLCHAT_TOKEN.mint]).catch(
        () => null,
      ),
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
        .then((body) => body[SOLCHAT_TOKEN.mint]?.usdPrice ?? null)
        .catch(() => null),
      import("@/lib/faucetToken.server")
        .then((module) => module.getTokenTreasuryState())
        .then((state) => state.tokenBalance)
        .catch(() => null),
      readSnapshots(),
    ]);

    const totalSupply = supply?.value.uiAmount ?? null;
    const circulating =
      totalSupply === null ? null : Math.max(0, totalSupply - (treasury ?? 0));

    const days: EconomyDay[] = history.map((row, index) => {
      const previous = index > 0 ? history[index - 1] : undefined;
      const change = previous ? row.totalSupply - previous.totalSupply : 0;
      return {
        date: row.date,
        totalSupply: row.totalSupply,
        circulatingSupply: row.circulatingSupply,
        burnedSupply: row.burnedSupply,
        minted: Math.max(0, change),
        burned: Math.max(0, -change),
        holders: row.holders,
      };
    });

    const burnDays = days.slice(1);
    const burnPerDay =
      burnDays.length > 0
        ? burnDays.reduce((sum, day) => sum + day.burned, 0) / burnDays.length
        : null;

    return {
      fetchedAt: new Date().toISOString(),
      mint: SOLCHAT_TOKEN.mint,
      launchSupply: SOLCHAT_LAUNCH_SUPPLY,
      totalSupply,
      circulatingSupply: circulating,
      treasuryHeld: treasury,
      burnedTotal: totalSupply === null ? null : Math.max(0, SOLCHAT_LAUNCH_SUPPLY - totalSupply),
      holders,
      priceUsd: price,
      marketCapUsd: totalSupply !== null && price !== null ? totalSupply * price : null,
      burnPerDay,
      burnLast24h: days.length > 1 ? (days[days.length - 1]?.burned ?? 0) : null,
      mintPerDay: 0,
      days,
    };
  },
);

/** Daily snapshots are public data, read with the publishable key. */
async function readSnapshots() {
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
      .select("captured_on, total_supply, circulating_supply, burned_supply, holders")
      .order("captured_on", { ascending: true })
      .limit(180);
    return (data ?? []).map((row) => ({
      date: row.captured_on as string,
      totalSupply: Number(row.total_supply ?? 0),
      circulatingSupply: Number(row.circulating_supply ?? 0),
      burnedSupply: Number(row.burned_supply ?? 0),
      holders: Number(row.holders ?? 0),
    }));
  } catch {
    return [];
  }
}
