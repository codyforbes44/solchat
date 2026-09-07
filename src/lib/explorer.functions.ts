import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type PublicAccountSnapshot = {
  address: string;
  fetchedAt: string;
  balanceSol: number;
  solPriceUsd: number | null;
  exists: boolean;
  isProgram: boolean;
  programOwner: string | null;
  accountType: string | null;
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

const addressSchema = z.object({
  address: z
    .string()
    .trim()
    .min(32, { message: "That doesn't look like a Solana address." })
    .max(44, { message: "That doesn't look like a Solana address." })
    .regex(/^[1-9A-HJ-NP-Za-km-z]+$/, { message: "That doesn't look like a Solana address." }),
});

/**
 * Public read of any Solana account: SOL balance, SPL token holdings (priced
 * where a quote exists) and the most recent transactions touching it.
 */
export const lookupAccount = createServerFn({ method: "POST" })
  .inputValidator((input) => addressSchema.parse(input))
  .handler(async ({ data }): Promise<PublicAccountSnapshot> => {
    const [{ getAccountOverview, getRecentActivity, getTokenHoldings, isLikelyAddress }, prices] =
      await Promise.all([import("@/lib/quicknode.server"), import("@/lib/prices.server")]);

    if (!isLikelyAddress(data.address)) {
      throw new Error("That doesn't look like a Solana address.");
    }

    const [account, tokens, activity, quotes] = await Promise.all([
      getAccountOverview(data.address),
      getTokenHoldings(data.address).catch(() => []),
      getRecentActivity(data.address, 15).catch(() => []),
      prices.getTokenPrices().catch(() => []),
    ]);

    const trackedByMint = new Map<string, { symbol: string; name: string }>(
      prices.TRACKED_TOKENS.map((token) => [
        token.mint as string,
        { symbol: token.symbol, name: token.name },
      ]),
    );
    const byMintQuote = new Map(quotes.map((quote) => [quote.mint, quote]));
    const solQuote = byMintQuote.get("So11111111111111111111111111111111111111112");

    const holdings = tokens.map((token) => {
      const meta = trackedByMint.get(token.mint);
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
      address: data.address,
      fetchedAt: new Date().toISOString(),
      balanceSol: account.balanceSol,
      solPriceUsd: solQuote?.usdPrice ?? null,
      exists: account.exists,
      isProgram: account.isProgram,
      programOwner: account.programOwner,
      accountType: account.accountType,
      holdings,
      activity,
    };
  });
