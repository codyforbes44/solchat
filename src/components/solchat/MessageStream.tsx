import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Anchor, ArrowUp, Coins, Reply, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";


import emptyArt from "@/assets/solchat-empty.png";
import { supabase } from "@/integrations/supabase/client";
import { ChainText, ExplorerLink } from "./ChainText";
import { Identicon } from "./Identicon";
import { useProfiles } from "./useSolChatData";
import { dayLabel, messageTime, shortAddress, type ChatMessage } from "@/lib/solchat";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { confirmSignature, getBlockhash } from "@/lib/tokenpay.functions";

type StreamProps = {
  kind: "room" | "dm";
  threadId: string;
  myId: string;
  title: string;
  subtitle: string;
  placeholder: string;
  /** Opens the token panel, optionally aimed at one member. */
  onSendTokens?: (recipientId?: string) => void;
  /** Lets members write a message permanently to Solana as a memo transaction. */
  allowOnChain?: boolean;
};

export function MessageStream({
  kind,
  threadId,
  myId,
  title,
  subtitle,
  placeholder,
  onSendTokens,
  allowOnChain = false,
}: StreamProps) {
  const queryClient = useQueryClient();
  const table = kind === "room" ? "room_messages" : "dm_messages";
  const idColumn = kind === "room" ? "room_id" : "conversation_id";
  const queryKey = ["messages", kind, threadId];

  const profiles = useProfiles();
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // On-chain writing is on by default wherever it's available; each message
  // still needs the member's wallet approval and pays the network fee.
  const [anchorOnChain, setAnchorOnChain] = useState(allowOnChain);
  const fetchBlockhash = useServerFn(getBlockhash);
  const confirm = useServerFn(confirmSignature);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = useQuery({
    queryKey,
    queryFn: async (): Promise<ChatMessage[]> => {
      const columns = "id, body, created_at, sender_id, reply_to";
      const { data, error } =
        kind === "room"
          ? await supabase
              .from("room_messages")
              .select(columns)
              .eq("room_id", threadId)
              .order("created_at", { ascending: true })
              .limit(300)
          : await supabase
              .from("dm_messages")
              .select(columns)
              .eq("conversation_id", threadId)
              .order("created_at", { ascending: true })
              .limit(300);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });


  useEffect(() => {
    const channel = supabase
      .channel(`${table}:${threadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table, filter: `${idColumn}=eq.${threadId}` },
        (payload) => {
          const row = payload.new as ChatMessage;
          queryClient.setQueryData<ChatMessage[]>(queryKey, (prev) => {
            if (!prev) return prev;
            if (prev.some((m) => m.id === row.id)) return prev;
            return [...prev, row];
          });
          void queryClient.invalidateQueries({ queryKey: ["profiles"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, idColumn, threadId, queryClient]);

  useEffect(() => {
    composerRef.current?.focus();
    setReplyTo(null);
  }, [threadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.data?.length, threadId]);

  const send = useMutation({
    mutationFn: async (input: { body: string; replyTo: string | null; anchor: boolean }) => {
      let body = input.body;
      if (input.anchor) {
        const { postOnChainMemo } = await import("@/lib/solanaTx");
        const context = await fetchBlockhash();
        const { signature } = await postOnChainMemo({ text: input.body, ...context });
        const result = await confirm({ data: { signature } });
        body = `${input.body}\n\nWritten on-chain · ${signature}`;
        toast.success(
          result.confirmed ? "Message written to Solana." : "Sent to Solana — still confirming.",
        );
      }
      const columns = "id, body, created_at, sender_id, reply_to";
      const { data, error } =
        kind === "room"
          ? await supabase
              .from("room_messages")
              .insert({
                room_id: threadId,
                sender_id: myId,
                body,
                reply_to: input.replyTo,
              })
              .select(columns)
              .maybeSingle()
          : await supabase
              .from("dm_messages")
              .insert({
                conversation_id: threadId,
                sender_id: myId,
                body,
                reply_to: input.replyTo,
              })
              .select(columns)
              .maybeSingle();
      if (error) throw new Error(error.message);
      if (kind === "dm") {
        await supabase
          .from("dm_conversations")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", threadId);
      }
      return data as ChatMessage;
    },
    onSuccess: (row) => {
      queryClient.setQueryData<ChatMessage[]>(queryKey, (prev) => {
        if (!prev) return [row];
        if (prev.some((m) => m.id === row.id)) return prev;
        return [...prev, row];
      });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      composerRef.current?.focus();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submit() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    send.mutate({ body, replyTo: replyTo?.id ?? null, anchor: anchorOnChain });
    setReplyTo(null);
  }

  function startReply(message: ChatMessage) {
    setReplyTo(message);
    composerRef.current?.focus();
  }

  const byId = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const row of messages.data ?? []) map.set(row.id, row);
    return map;
  }, [messages.data]);

  const grouped = useMemo(() => {
    const rows = messages.data ?? [];
    return rows.map((message, index) => {
      const previous = rows[index - 1];
      const sameSender = previous?.sender_id === message.sender_id;
      const closeInTime =
        previous &&
        new Date(message.created_at).getTime() - new Date(previous.created_at).getTime() < 4 * 60_000;
      const newDay = !previous || dayLabel(previous.created_at) !== dayLabel(message.created_at);
      const compact = Boolean(sameSender && closeInTime && !newDay && !message.reply_to);
      return { message, compact, newDay };
    });
  }, [messages.data]);

  function authorName(senderId: string) {
    const author = profiles.data?.[senderId];
    return author?.display_name || author?.handle || "anon";
  }


  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-surface/60 px-4 py-3 backdrop-blur sm:px-5 sm:py-3.5">
        <div className="min-w-0">
          <h1 className="truncate font-display text-sm font-semibold text-foreground sm:text-base">
            {title}
          </h1>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-mint sm:text-[11px]">
          <span className="size-1.5 animate-pulse rounded-full bg-mint" />
          live
        </span>
      </header>

      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-5 sm:py-6">
        {messages.isLoading ? (
          <p className="font-mono text-xs text-muted-foreground">Syncing messages…</p>
        ) : grouped.length === 0 ? (
          <div className="mx-auto mt-6 flex max-w-xs flex-col items-center text-center">
            <img
              src={emptyArt}
              alt=""
              loading="lazy"
              width={640}
              height={640}
              className="w-40 opacity-70 sm:w-48"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Nothing here yet. Drop the first message.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col">
            {grouped.map(({ message, compact, newDay }) => {
              const author = profiles.data?.[message.sender_id];
              const name = author?.display_name || author?.handle || "anon";
              const mine = message.sender_id === myId;
              return (
                <div key={message.id}>
                  {newDay ? (
                    <div className="my-5 flex items-center gap-3">
                      <span className="h-px flex-1 bg-border" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                        {dayLabel(message.created_at)}
                      </span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      "group relative flex animate-sol-rise gap-2.5 rounded-sm px-1 py-1 hover:bg-accent/40 sm:gap-3 sm:px-2",
                      compact ? "mt-0.5" : "mt-4",
                    )}
                  >
                    {compact ? (
                      <span className="w-8 shrink-0 pt-1 text-right font-mono text-[10px] text-muted-foreground/40 sm:w-9 md:text-transparent md:group-hover:text-muted-foreground">
                        {messageTime(message.created_at)}
                      </span>
                    ) : (
                      <Identicon id={message.sender_id} label={name} size={32} />
                    )}
                    <div className="min-w-0 flex-1">
                      {message.reply_to ? (
                        <div className="mb-1 flex min-w-0 items-center gap-1.5 border-l-2 border-primary/60 pl-2">
                          <Reply className="size-3 shrink-0 text-muted-foreground" />
                          {byId.get(message.reply_to) ? (
                            <p className="min-w-0 truncate text-xs text-muted-foreground">
                              <span className="font-display font-semibold text-foreground/70">
                                {authorName(byId.get(message.reply_to)!.sender_id)}
                              </span>{" "}
                              {byId.get(message.reply_to)!.body}
                            </p>
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              earlier message
                            </p>
                          )}
                        </div>
                      ) : null}
                      {compact ? null : (
                        <p className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={cn(
                              "font-display text-sm font-semibold",
                              mine ? "text-mint" : "text-foreground",
                            )}
                          >
                            {name}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            @{author?.handle ?? "unknown"}
                          </span>
                          {author?.wallet_address ? (
                            <ExplorerLink
                              value={author.wallet_address}
                              className="rounded-sm border border-border px-1.5 font-mono text-[10px] text-primary transition-colors hover:border-primary hover:text-mint"
                            >
                              {shortAddress(author.wallet_address)}
                            </ExplorerLink>
                          ) : null}
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {messageTime(message.created_at)}
                          </span>
                        </p>
                      )}
                      <ChainText
                        text={message.body}
                        className="text-sm leading-relaxed text-foreground/90"
                      />
                    </div>
                    <div className="absolute right-1 top-1 flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                      {onSendTokens && !mine && author?.wallet_address ? (
                        <button
                          type="button"
                          onClick={() => onSendTokens(message.sender_id)}
                          aria-label={`Send $SOLCHAT to ${name}`}
                          className="inline-flex items-center gap-1 rounded-sm border border-border bg-card px-1.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:border-mint hover:text-mint"
                        >
                          <Coins className="size-3" />
                          Send
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => startReply(message)}
                        aria-label={`Reply to ${name}`}
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-card px-1.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                      >
                        <Reply className="size-3" />
                        Reply
                      </button>
                    </div>
                  </div>

                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-border bg-surface/60 px-3 py-3 sm:px-5 sm:py-4">
        {replyTo ? (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-sm border border-border border-l-2 border-l-primary bg-card px-3 py-2">
            <Reply className="size-3.5 shrink-0 text-primary" />
            <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              Replying to{" "}
              <span className="font-display font-semibold text-foreground/80">
                {authorName(replyTo.sender_id)}
              </span>{" "}
              · {replyTo.body}
            </p>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Cancel reply"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-sm border border-border bg-card px-3 py-2 focus-within:border-primary">
          {onSendTokens ? (
            <button
              type="button"
              onClick={() => onSendTokens(replyTo?.sender_id)}
              aria-label="Send $SOLCHAT"
              title="Send $SOLCHAT"
              className="mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-mint hover:text-mint"
            >
              <Coins className="size-4" />
            </button>
          ) : null}

          {allowOnChain ? (
            <button
              type="button"
              onClick={() => setAnchorOnChain((previous) => !previous)}
              aria-pressed={anchorOnChain}
              aria-label="Write this message on-chain"
              title="Write this message on-chain"
              className={cn(
                "mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-sm border transition-colors",
                anchorOnChain
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:border-primary hover:text-primary",
              )}
            >
              <Anchor className="size-4" />
            </button>
          ) : null}

          <Textarea
            ref={composerRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder={placeholder}
            className="max-h-40 min-h-9 resize-none border-0 bg-transparent px-0 py-1.5 text-sm shadow-none focus-visible:ring-0"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!draft.trim() || send.isPending}
            aria-label="Send message"
            className="mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-sm bg-sol-gradient text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-3xl font-mono text-[10px] text-muted-foreground">
          {send.isPending && anchorOnChain
            ? "Approve the transaction in your wallet…"
            : anchorOnChain
              ? "On-chain mode is on · your wallet signs each message and pays the small network fee — tap the anchor to turn it off"
              : "Enter to send · Shift + Enter for a new line"}
        </p>
      </div>
    </section>
  );
}
