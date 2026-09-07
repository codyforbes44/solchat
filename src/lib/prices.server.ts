/**
 * Token spot prices from Jupiter's public price API (no credential needed).
 * QuickNode's JSON-RPC exposes chain state, not market prices, so the
 * dashboard pairs on-chain reads with this quote source.
 */

export const TRACKED_TOKENS = [
  { symbol: "SOL", name: "Solana", mint: "So11111111111111111111111111111111111111112" },
  { symbol: "USDC", name: "USD Coin", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { symbol: "JUP", name: "Jupiter", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "JTO", name: "Jito", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL" },
  { symbol: "PYTH", name: "Pyth Network", mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3" },
  { symbol: "BONK", name: "Bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
] as const;

export type TokenPrice = {
  fetchedAt?: string;
  symbol: string;
  name: string;
  mint: string;
  usdPrice: number | null;
  change24hPercent: number | null;
  liquidityUsd: number | null;
};

type JupEntry = {
  usdPrice?: number;
  priceChange24h?: number;
  liquidity?: number;
};

export async function getTokenPrices(): Promise<TokenPrice[]> {
  const ids = TRACKED_TOKENS.map((token) => token.mint).join(",");
  let quotes: Record<string, JupEntry> = {};

  try {
    const response = await fetch(`https://lite-api.jup.ag/price/v3?ids=${ids}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (response.ok) {
      quotes = (await response.json()) as Record<string, JupEntry>;
    }
  } catch {
    quotes = {};
  }

  return TRACKED_TOKENS.map((token) => {
    const quote = quotes[token.mint];
    return {
      symbol: token.symbol,
      name: token.name,
      mint: token.mint,
      usdPrice: typeof quote?.usdPrice === "number" ? quote.usdPrice : null,
      change24hPercent: typeof quote?.priceChange24h === "number" ? quote.priceChange24h : null,
      liquidityUsd: typeof quote?.liquidity === "number" ? quote.liquidity : null,
    };
  });
}
