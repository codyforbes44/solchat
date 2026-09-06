import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import { Activity, ArrowUp, Radar, TriangleAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Textarea } from "@/components/ui/textarea";
import { linkifyChainRefs } from "@/lib/explorer";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "How busy is Solana right now?",
  "Are priority fees high — good time to send?",
  "What's the circulating SOL supply?",
  "How far through the current epoch are we?",
];

const TOOL_LABELS: Record<string, string> = {
  networkPulse: "Reading network state",
  accountOverview: "Looking up account",
  recentActivity: "Fetching recent transactions",
  transactionSummary: "Inspecting transaction",
  tokenOverview: "Reading token mint",
  tokenHoldings: "Reading token holdings",
  priorityFees: "Sampling priority fees",
};

export function PublicOracle() {
  const [input, setInput] = useState("");
  const streamRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/public/chat" }),
    [],
  );
  const { messages, sendMessage, status, error } = useChat({ transport });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream || messages.length === 0) return;
    stream.scrollTop = stream.scrollHeight;
  }, [messages, busy]);

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setInput("");
    void sendMessage({ text: trimmed });
  }

  return (
    <div className="overflow-hidden rounded-sm border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-sol-gradient">
            <Radar className="size-4 text-primary-foreground" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">Solscribe</p>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              live chain reads · no sign-in
            </p>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-sm border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-mint">
          <Activity className="size-3" />
          node linked
        </span>
      </div>

      <div
        ref={streamRef}
        className="sol-scroll h-72 overflow-y-auto px-4 py-4 sm:h-80"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Ask the on-chain analyst anything about Solana. Every answer is read live from a
              Solana node — balances, token holders, transactions and network load. It never
              guesses numbers.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => submit(suggestion)}
                  className="rounded-sm border border-border bg-background px-3 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message) => {
              const mine = message.role === "user";
              return (
                <div key={message.id} className="flex flex-col gap-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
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
                                ? "border border-border bg-background px-3 py-2 text-foreground"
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
                        const done = (part as { state?: string }).state === "output-available";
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

      <div className="border-t border-border bg-surface/60 px-4 py-3">
        <div className="flex items-end gap-2 rounded-sm border border-border bg-background px-3 py-2 focus-within:border-primary">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(input);
              }
            }}
            placeholder="Ask about the network, a wallet, a mint or a signature…"
            rows={1}
            aria-label="Ask Solscribe about Solana"
            className="max-h-24 min-h-9 resize-none border-0 bg-transparent px-0 py-1.5 text-sm shadow-none focus-visible:ring-0"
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
        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
          demo · read-only · no signing ·{" "}
          <Link to="/auth" className="text-mint underline-offset-2 hover:underline">
            create a handle for the full assistant
          </Link>
        </p>
      </div>
    </div>
  );
}
