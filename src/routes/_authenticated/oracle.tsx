import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import { Activity, ArrowUp, Radar, Sparkles, TriangleAlert } from "lucide-react";

import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { linkifyChainRefs } from "@/lib/explorer";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/oracle")({
  head: () => ({
    meta: [
      { title: "Solscribe · Live Solana insight in SolChat" },
      {
        name: "description",
        content:
          "Ask Solscribe about wallets, tokens, transactions and network load — answered with live Solana data read straight from a QuickNode node.",
      },
      { property: "og:title", content: "Solscribe · Live Solana insight in SolChat" },
      {
        property: "og:description",
        content:
          "An on-chain analyst in your chat sidebar: balances, token holders, transaction forensics and congestion, all read live.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OraclePage,
});

const SUGGESTIONS = [
  "How busy is Solana right now?",
  "What are priority fees looking like — good time to send?",
  "Break down the last 5 transactions for an address I give you",
  "What's in my wallet right now?",
  "What are my last transactions?",
  "Who are the biggest holders of a token mint?",
];

const TOOL_LABELS: Record<string, string> = {
  networkPulse: "Reading network state",
  accountOverview: "Looking up account",
  recentActivity: "Fetching recent transactions",
  transactionSummary: "Inspecting transaction",
  tokenOverview: "Reading token mint",
  tokenHoldings: "Reading token holdings",
  priorityFees: "Sampling priority fees",
  myWalletOverview: "Reading your wallet balance",
  myWalletHoldings: "Reading your token holdings",
  myWalletActivity: "Reading your recent transactions",
};

function OraclePage() {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // The endpoint reads the caller's linked wallet from this token, so it can
  // answer "what's in my wallet" without being told an address.
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        fetch: async (input, init) => {
          const { data } = await supabase.auth.getSession();
          const headers = new Headers(init?.headers);
          const token = data.session?.access_token;
          if (token) headers.set("Authorization", `Bearer ${token}`);
          return fetch(input, { ...init, headers });
        },
      }),
    [],
  );
  const { messages, sendMessage, status, error } = useChat({ transport });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setInput("");
    void sendMessage({ text: trimmed });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-surface/70 px-3 py-3 sm:flex sm:justify-between sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-sol-gradient">
            <Radar className="size-4 text-primary-foreground" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold sm:text-base">Solscribe</h1>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              live chain reads
            </p>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-sm border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-mint">
          <Activity className="size-3" />
          node linked
        </span>
      </header>

      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-5 sm:py-6">
        <div className="mx-auto max-w-3xl">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center gap-6 py-10 text-center">
              <span className="grid size-14 place-items-center rounded-sm bg-sol-gradient sol-glow">
                <Sparkles className="size-6 text-primary-foreground" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold sm:text-2xl">
                  Ask anything about the chain
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Solscribe reads Solana live for every answer — balances, token holders,
                  transaction forensics and network congestion. It never guesses numbers.
                </p>
              </div>
              <div className="grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => submit(suggestion)}
                    className="rounded-sm border border-border bg-card px-3 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {messages.map((message) => {
                const mine = message.role === "user";
                return (
                  <div key={message.id} className="animate-sol-rise">
                    <p
                      className={cn(
                        "mb-1.5 font-mono text-[10px] uppercase tracking-[0.2em]",
                        mine ? "text-muted-foreground" : "text-mint",
                      )}
                    >
                      {mine ? "you" : "solscribe"}
                    </p>
                    <div className="flex flex-col gap-2">
                      {message.parts.map((part, index) => {
                        if (part.type === "text") {
                          return (
                            <div
                              key={index}
                              className={cn(
                                "rounded-sm text-sm leading-relaxed",
                                mine
                                  ? "border border-border bg-card px-3 py-2 text-foreground"
                                  : "text-foreground/90",
                              )}
                            >
                              {mine ? (
                                <p className="whitespace-pre-wrap break-words">{part.text}</p>
                              ) : (
                                <div className="sol-prose">
                                  <ReactMarkdown
                                  components={{
                                    a: ({ node: _node, ...props }) => (
                                      <a {...props} target="_blank" rel="noreferrer noopener" />
                                    ),
                                  }}
                                >
                                  {linkifyChainRefs(part.text)}
                                </ReactMarkdown>
                                </div>
                              )}
                            </div>
                          );
                        }

                        if (part.type.startsWith("tool-")) {
                          const name = part.type.slice(5);
                          const state = (part as { state?: string }).state;
                          const done = state === "output-available";
                          return (
                            <p
                              key={index}
                              className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground"
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  done ? "bg-mint" : "animate-pulse bg-primary",
                                )}
                              />
                              {TOOL_LABELS[name] ?? name}
                              {done ? " · done" : "…"}
                            </p>
                          );
                        }

                        return null;
                      })}
                    </div>
                  </div>
                );
              })}
              {busy ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  <span className="mr-2 inline-block size-1.5 animate-pulse rounded-full bg-primary align-middle" />
                  reading the chain…
                </p>
              ) : null}
              {error ? (
                <p className="flex items-start gap-2 rounded-sm border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-foreground">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                  {error.message || "That request failed. Try again in a moment."}
                </p>
              ) : null}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border bg-surface/60 px-3 py-3 sm:px-5 sm:py-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-sm border border-border bg-card px-3 py-2 focus-within:border-primary">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(input);
              }
            }}
            placeholder="Ask about a wallet, a mint, a signature, or the network…"
            rows={1}
            className="max-h-32 min-h-9 resize-none border-0 bg-transparent px-0 py-1.5 text-sm shadow-none focus-visible:ring-0"
          />
          <button
            type="button"
            onClick={() => submit(input)}
            disabled={busy || input.trim().length === 0}
            aria-label="Send message"
            className="grid size-8 shrink-0 place-items-center rounded-sm bg-sol-gradient text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-3xl font-mono text-[10px] text-muted-foreground">
          answers read live from the chain · no trading, no signing
        </p>
      </div>
    </div>
  );
}
