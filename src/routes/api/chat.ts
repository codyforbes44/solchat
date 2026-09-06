import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, stepCountIs, tool, type UIMessage } from "ai";
import { z } from "zod";

import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayRunId,
} from "@/lib/ai-gateway.server";
import {
  getAccountOverview,
  getNetworkPulse,
  getPriorityFeeSnapshot,
  getRecentActivity,
  getTokenHoldings,
  getTokenOverview,
  getTransactionSummary,
} from "@/lib/quicknode.server";

const SYSTEM_PROMPT = `You are Solscribe, the on-chain analyst inside SolChat.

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

const address = z.string().describe("A base58 Solana address / public key.");

const tools = {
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

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as { messages?: unknown };
        if (!Array.isArray(body.messages)) {
          return new Response("Messages are required", { status: 400 });
        }

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) {
          return new Response("The AI assistant is not configured.", { status: 500 });
        }

        const gateway = createLovableAiGatewayProvider(key, getLovableAiGatewayRunId(request));

        const result = streamText({
          model: gateway("google/gemini-3.7-flash"),
          system: SYSTEM_PROMPT,
          messages: await convertToModelMessages(body.messages as UIMessage[]),
          tools,
          stopWhen: stepCountIs(50),
          onError: ({ error }) => {
            console.error("solscribe stream error", error);
          },
        });

        return result.toUIMessageStreamResponse({
          originalMessages: body.messages as UIMessage[],
          onError: (error) =>
            error instanceof Error ? error.message : "The on-chain read failed.",
        });
      },
    },
  },
});
