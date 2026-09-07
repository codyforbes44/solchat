/** The $SOLCHAT token on Solana mainnet. */
export const SOLCHAT_TOKEN = {
  symbol: "$SOLCHAT",
  mint: "84eVh4aNx9STsRzrJFzf7rkyA3AXp23eauf6yZHWpump",
} as const;

export const SOLCHAT_LINKS = {
  explorer: `https://explorer.solana.com/address/${SOLCHAT_TOKEN.mint}`,
  pumpfun: `https://pump.fun/coin/${SOLCHAT_TOKEN.mint}`,
  dexscreener: `https://dexscreener.com/solana/${SOLCHAT_TOKEN.mint}`,
  jupiter: `https://jup.ag/swap/SOL-${SOLCHAT_TOKEN.mint}`,
} as const;
