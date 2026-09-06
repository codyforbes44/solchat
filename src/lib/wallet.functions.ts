import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type WalletSnapshot =
  | { linked: false }
  | {
      linked: true;
      address: string;
      fetchedAt: string;
      balanceSol: number;
      solPriceUsd: number | null;
      holdings: Array<{
        mint: string;
        symbol: string | null;
        name: string | null;
        amount: number | null;
        decimals: number;
        usdPrice: number | null;
        valueUsd: number | null;
      }>;
      activity: Array<{
        signature: string;
        slot: number;
        time: string | null;
        failed: boolean;
        memo: string | null;
      }>;
    };

/**
 * Live view of the signed-in user's linked wallet: SOL balance, SPL token
 * holdings (priced where a quote exists) and their most recent transactions.
 */
export const getMyWalletSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WalletSnapshot> => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .select("wallet_address")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);

    const address = profile?.wallet_address;
    if (!address) return { linked: false };

    const [{ getAccountOverview, getRecentActivity, getTokenHoldings }, prices] = await Promise.all([
      import("@/lib/quicknode.server"),
      import("@/lib/prices.server"),
    ]);

    const [account, tokens, activity, quotes] = await Promise.all([
      getAccountOverview(address),
      getTokenHoldings(address).catch(() => []),
      getRecentActivity(address, 15).catch(() => []),
      prices.getTokenPrices().catch(() => []),
    ]);

    const bySymbolMint = new Map<string, { symbol: string; name: string }>(
      prices.TRACKED_TOKENS.map((token) => [token.mint as string, { symbol: token.symbol, name: token.name }]),
    );
    const byMintQuote = new Map(quotes.map((quote) => [quote.mint, quote]));
    const solQuote = byMintQuote.get("So11111111111111111111111111111111111111112");

    const holdings = tokens.map((token) => {
      const meta = bySymbolMint.get(token.mint);
      const quote = byMintQuote.get(token.mint);
      const usdPrice = quote?.usdPrice ?? null;
      return {
        mint: token.mint,
        symbol: meta?.symbol ?? null,
        name: meta?.name ?? null,
        amount: token.amount,
        decimals: token.decimals,
        usdPrice,
        valueUsd: usdPrice !== null && token.amount !== null ? usdPrice * token.amount : null,
      };
    });

    return {
      linked: true,
      address,
      fetchedAt: new Date().toISOString(),
      balanceSol: account.balanceSol,
      solPriceUsd: solQuote?.usdPrice ?? null,
      holdings,
      activity,
    };
  });
