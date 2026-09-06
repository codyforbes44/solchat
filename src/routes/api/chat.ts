import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayRunId,
} from "@/lib/ai-gateway.server";
import {
  SOLSCRIBE_STOP,
  SOLSCRIBE_SYSTEM_PROMPT,
  solscribeTools,
} from "@/lib/solscribe.server";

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
          system: SOLSCRIBE_SYSTEM_PROMPT,
          messages: await convertToModelMessages(body.messages as UIMessage[]),
          tools: solscribeTools,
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
