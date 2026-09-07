import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import type { Database } from "@/integrations/supabase/types";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayRunId,
} from "@/lib/ai-gateway.server";
import {
  createViewerWalletTools,
  SOLSCRIBE_STOP,
  solscribeTools,
  viewerSystemPrompt,
} from "@/lib/solscribe.server";

function supabaseAsCaller(token: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        headers.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Resolves the caller's verified wallet address from their bearer token, if any. */
async function resolveViewerWallet(request: Request): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (token.split(".").length !== 3) return null;

  const supabase = supabaseAsCaller(token);
  if (!supabase) return null;

  const { data: claims, error: claimsError } = await supabase.auth.getClaims(token);
  const userId = claims?.claims?.sub;
  if (claimsError || !userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("wallet_address")
    .eq("id", userId)
    .maybeSingle();

  return profile?.wallet_address ?? null;
}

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

        const walletAddress = await resolveViewerWallet(request).catch(() => null);

        const gateway = createLovableAiGatewayProvider(key, getLovableAiGatewayRunId(request));

        const result = streamText({
          model: gateway("google/gemini-3.7-flash"),
          system: viewerSystemPrompt(walletAddress),
          messages: await convertToModelMessages(body.messages as UIMessage[]),
          tools: walletAddress
            ? { ...solscribeTools, ...createViewerWalletTools(walletAddress) }
            : solscribeTools,
          stopWhen: SOLSCRIBE_STOP,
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
