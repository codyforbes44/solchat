import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayRunId,
} from "@/lib/ai-gateway.server";
import {
  SOLSCRIBE_PUBLIC_STOP,
  SOLSCRIBE_PUBLIC_SYSTEM_PROMPT,
  publicChatBodySchema,
  publicRateLimit,
  solscribePublicTools,
} from "@/lib/solscribe.server";

export const Route = createFileRoute("/api/public/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!publicRateLimit(request)) {
          return new Response(
            "You've hit the demo limit for now — create a handle to keep asking.",
            { status: 429, headers: { "Retry-After": "60" } },
          );
        }

        const parsed = publicChatBodySchema.safeParse(await request.json());
        if (!parsed.success) {
          return new Response("That message couldn't be read. Try a shorter question.", {
            status: 400,
          });
        }

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) {
          return new Response("The AI assistant is not configured.", { status: 500 });
        }

        const messages = parsed.data.messages as unknown as UIMessage[];
        const gateway = createLovableAiGatewayProvider(key, getLovableAiGatewayRunId(request));

        const result = streamText({
          model: gateway("google/gemini-3.7-flash"),
          system: SOLSCRIBE_PUBLIC_SYSTEM_PROMPT,
          messages: await convertToModelMessages(messages),
          tools: solscribePublicTools,
          stopWhen: SOLSCRIBE_PUBLIC_STOP,
          onError: ({ error }) => {
            console.error("solscribe public stream error", error);
          },
        });

        return result.toUIMessageStreamResponse({
          originalMessages: messages,
          onError: (error) =>
            error instanceof Error ? error.message : "The on-chain read failed.",
        });
      },
    },
  },
});
