import { stepCountIs, tool } from "ai";
import { z } from "zod";

import {
  getAccountOverview,
  getNetworkPulse,
  getPriorityFeeSnapshot,
  getRecentActivity,
  getTokenHoldings,
  getTokenOverview,
  getTransactionSummary,
} from "@/lib/quicknode.server";

export const SOLSCRIBE_SYSTEM_PROMPT = `You are Solscribe, the on-chain analyst inside SolChat.

You answer questions about Solana using live data read from the app's QuickNode node.
Rules:
- Always call a tool before stating any on-chain number. Never guess balances, slots, supply, fees or history.
- If a question needs several reads (e.g. an account plus its recent activity), call several tools.
- Explain what the numbers mean for the user, not just the raw values. Be sharp and concise.
- Format answers in markdown: short paragraphs, bullet lists, bold key figures. Use inline code for addresses and signatures.
- Truncate long addresses in prose as first4…last4 but keep the full value in code spans when it matters.
- You cannot send transactions, sign anything, or move funds. Say so plainly if asked.
- If a tool reports the endpoint is not configured or fails, tell the user the node read failed and what you were trying to fetch.
- You do not know token prices or off-chain market data; say so instead of inventing them.`;

export const SOLSCRIBE_PUBLIC_SYSTEM_PROMPT = `${SOLSCRIBE_SYSTEM_PROMPT}
- You are running as the public demo on the SolChat landing page for a visitor who has not signed in.
- Keep answers tight: at most a few short bullet lists or paragraphs.
- Only answer questions about Solana, on-chain data, or what SolChat does. For anything else, say that's outside what you cover here and offer a Solana question instead.
- SolChat is real-time messaging for Solana: public rooms, private one-to-one DMs, and wallet verification by signing a message. Never claim any other feature (no encryption claims, no trading, no payments).
- When it fits naturally, mention that creating a SolChat handle unlocks the full assistant alongside rooms and DMs. Never do this more than once in a conversation.`;

const address = z.string().describe("A base58 Solana address / public key.");

export const solscribeTools = {
  networkPulse: tool({
    description:
      "Live Solana network state: current slot, block height, epoch progress, TPS, supply and node version.",
    inputSchema: z.object({}),
    execute: async () => getNetworkPulse(),
  }),
  accountOverview: tool({
    description:
      "Look up a Solana account or wallet: SOL balance, owning program, whether it is a program, and parsed account info.",
    inputSchema: z.object({ address }),
    execute: async ({ address }) => getAccountOverview(address.trim()),
  }),
  recentActivity: tool({
    description: "Most recent confirmed transaction signatures for an address, newest first.",
    inputSchema: z.object({
      address,
      limit: z.number().describe("How many signatures to fetch, 1-25."),
    }),
    execute: async ({ address, limit }) => getRecentActivity(address.trim(), limit),
  }),
  transactionSummary: tool({
    description:
      "Inspect one transaction by signature: slot, time, success, fee, SOL balance changes and program logs.",
    inputSchema: z.object({ signature: z.string().describe("Base58 transaction signature.") }),
    execute: async ({ signature }) => getTransactionSummary(signature.trim()),
  }),
  tokenOverview: tool({
    description: "SPL token mint details: decimals, circulating supply and largest token accounts.",
    inputSchema: z.object({ mint: address }),
    execute: async ({ mint }) => getTokenOverview(mint.trim()),
  }),
  tokenHoldings: tool({
    description: "SPL tokens held by a wallet, largest balances first.",
    inputSchema: z.object({ owner: address }),
    execute: async ({ owner }) => getTokenHoldings(owner.trim()),
  }),
  priorityFees: tool({
    description:
      "Recent prioritization fee distribution in micro-lamports — use it to advise on how congested the chain is.",
    inputSchema: z.object({}),
    execute: async () => getPriorityFeeSnapshot(),
  }),
};

/**
 * Tools bound to the signed-in user's own linked wallet. The address is never
 * taken from the conversation — it comes from their verified profile.
 */
export function createViewerWalletTools(walletAddress: string) {
  return {
    myWalletOverview: tool({
      description:
        "The signed-in user's own linked wallet: SOL balance, USD value of that balance, and account details. Use this whenever they say 'my wallet', 'my balance', 'my SOL'.",
      inputSchema: z.object({}),
      execute: async () => {
        const { getTokenPrices } = await import("@/lib/prices.server");
        const [account, quotes] = await Promise.all([
          getAccountOverview(walletAddress),
          getTokenPrices().catch(() => []),
        ]);
        const sol = quotes.find(
          (quote) => quote.mint === "So11111111111111111111111111111111111111112",
        );
        return {
          ...account,
          solPriceUsd: sol?.usdPrice ?? null,
          balanceUsd: sol?.usdPrice != null ? sol.usdPrice * account.balanceSol : null,
        };
      },
    }),
    myWalletHoldings: tool({
      description:
        "SPL tokens held by the signed-in user's own linked wallet, priced in USD where a quote exists. Use for 'my holdings', 'my tokens', 'what am I holding'.",
      inputSchema: z.object({}),
      execute: async () => {
        const { getTokenPrices, TRACKED_TOKENS } = await import("@/lib/prices.server");
        const [tokens, quotes] = await Promise.all([
          getTokenHoldings(walletAddress),
          getTokenPrices().catch(() => []),
        ]);
        const meta = new Map(TRACKED_TOKENS.map((token) => [token.mint as string, token]));
        const byMint = new Map(quotes.map((quote) => [quote.mint, quote]));
        return tokens.map((token) => {
          const usdPrice = byMint.get(token.mint)?.usdPrice ?? null;
          return {
            ...token,
            symbol: meta.get(token.mint)?.symbol ?? null,
            name: meta.get(token.mint)?.name ?? null,
            usdPrice,
            valueUsd: usdPrice != null && token.amount != null ? usdPrice * token.amount : null,
          };
        });
      },
    }),
    myWalletActivity: tool({
      description:
        "Most recent transactions for the signed-in user's own linked wallet, newest first. Use for 'my last transactions', 'what did I just do'.",
      inputSchema: z.object({
        limit: z.number().describe("How many signatures to fetch, 1-25."),
      }),
      execute: async ({ limit }) =>
        getRecentActivity(walletAddress, Math.min(Math.max(limit, 1), 25)),
    }),
  };
}

/** System prompt tuned to whether the caller has a wallet linked. */
export function viewerSystemPrompt(walletAddress: string | null) {
  if (!walletAddress) {
    return `${SOLSCRIBE_SYSTEM_PROMPT}
- The signed-in user has no wallet linked yet, so you cannot read "their" balance or holdings. If they ask about their own wallet, tell them to link one in Settings by signing a message, or paste an address for you to look up.`;
  }
  return `${SOLSCRIBE_SYSTEM_PROMPT}
- The signed-in user has a verified wallet linked: ${walletAddress}. When they say "my wallet", "my balance", "my holdings" or "my transactions", use the myWallet* tools — never ask them for their address.
- Their linked wallet is read-only to you: you can report balances, holdings and history, but you cannot move funds or sign anything.`;
}

export const SOLSCRIBE_STOP = stepCountIs(50);

/** Public demo tool set: read-only network + lookup tools, capped step budget. */
export const solscribePublicTools = solscribeTools;
export const SOLSCRIBE_PUBLIC_STOP = stepCountIs(12);

/**
 * Guards the public demo endpoint: bounded conversation size and message length,
 * so an anonymous caller cannot push huge payloads through the AI gateway.
 */
export const publicChatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        id: z.string().max(128).optional(),
        role: z.enum(["user", "assistant", "system"]),
        parts: z
          .array(
            z
              .object({ type: z.string().max(64) })
              .passthrough()
              .refine(
                (part) => {
                  if (part.type !== "text") return true;
                  const text = (part as Record<string, unknown>)["text"];
                  return typeof text === "string" && text.length <= 2000;
                },
                { message: "Message is too long." },
              ),

          )
          .max(24),
      }),
    )
    .min(1)
    .max(24),
});

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits = new Map<string, number[]>();

/** Best-effort in-memory rate limit per client for the public demo endpoint. */
export function publicRateLimit(request: Request) {
  const key =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "anonymous";
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    if (hits.size > 5000) hits.clear();
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
