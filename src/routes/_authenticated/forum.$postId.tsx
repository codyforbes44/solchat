import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUp, Send } from "lucide-react";

import { ChatShell } from "@/components/solchat/ChatShell";
import { ChainText } from "@/components/solchat/ChainText";
import { Identicon } from "@/components/solchat/Identicon";
import { useProfiles } from "@/components/solchat/useSolChatData";
import {
  useCreateReply,
  useForumPost,
  useTogglePostVote,
  useToggleReplyVote,
} from "@/components/solchat/useForumData";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/forum/$postId")({
  head: () => ({
    meta: [
      { title: "Discussion — SolChat forum" },
      {
        name: "description",
        content: "Read the answers, add your own and upvote the replies that solve the question.",
      },
      { property: "og:title", content: "Discussion — SolChat forum" },
      {
        property: "og:description",
        content: "A Solana question and its community answers on SolChat.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForumThread,
});

function stamp(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function VoteButton({
  votes,
  voted,
  onClick,
}: {
  votes: number;
  voted: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={voted ? "Remove upvote" : "Upvote"}
      className={cn(
        "flex h-fit w-11 shrink-0 flex-col items-center gap-0.5 rounded-sm border border-border py-1.5 transition-colors hover:border-primary",
        voted && "border-primary bg-accent",
      )}
    >
      <ArrowUp className={cn("size-4", voted ? "text-mint" : "text-muted-foreground")} />
      <span className="font-mono text-xs text-foreground">{votes}</span>
    </button>
  );
}

function ForumThread() {
  const { postId } = Route.useParams();
  const thread = useForumPost(postId);
  const profiles = useProfiles();
  const togglePostVote = useTogglePostVote();
  const toggleReplyVote = useToggleReplyVote();
  const createReply = useCreateReply(postId);
  const [draft, setDraft] = useState("");

  async function send() {
    const body = draft.trim();
    if (!body) return;
    await createReply.mutateAsync(body);
    setDraft("");
  }

  const post = thread.data?.post;
  const replies = thread.data?.replies ?? [];

  function nameFor(id: string) {
    const profile = profiles.data?.[id];
    return profile?.display_name || profile?.handle || "anon";
  }

  return (
    <ChatShell>
      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-3xl">
          <Link
            to="/forum"
            className="mb-5 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Forum
          </Link>

          {thread.isLoading ? (
            <p className="font-mono text-xs text-muted-foreground">Loading discussion…</p>
          ) : null}

          {thread.data === null ? (
            <p className="rounded-sm border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              This discussion no longer exists.
            </p>
          ) : null}

          {post ? (
            <>
              <article className="flex gap-3 rounded-sm border border-border bg-card p-4">
                <VoteButton
                  votes={post.votes}
                  voted={post.voted}
                  onClick={() => togglePostVote.mutate({ postId: post.id, voted: post.voted })}
                />
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg font-semibold text-foreground sm:text-xl">{post.title}</h1>
                  {post.body ? (
                    <div className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground/90">
                      <ChainText text={post.body} />
                    </div>
                  ) : null}
                  <div className="mt-3 flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                    <Identicon id={post.author_id} label={nameFor(post.author_id)} size={16} />
                    <span className="truncate">{nameFor(post.author_id)}</span>
                    <span>·</span>
                    <span>{stamp(post.created_at)}</span>
                  </div>
                </div>
              </article>

              <p className="mt-6 mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {replies.length} {replies.length === 1 ? "reply" : "replies"}
              </p>

              <ul className="flex flex-col gap-2">
                {replies.map((reply) => (
                  <li key={reply.id} className="flex gap-3 rounded-sm border border-border bg-card p-3">
                    <VoteButton
                      votes={reply.votes}
                      voted={reply.voted}
                      onClick={() =>
                        toggleReplyVote.mutate({ replyId: reply.id, voted: reply.voted })
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                        <Identicon id={reply.author_id} label={nameFor(reply.author_id)} size={16} />
                        <span className="truncate">{nameFor(reply.author_id)}</span>
                        <span>·</span>
                        <span>{stamp(reply.created_at)}</span>
                      </div>
                      <div className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground/90">
                        <ChainText text={reply.body} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 rounded-sm border border-border bg-card p-3">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={3}
                  placeholder="Write a reply…"
                  className="w-full resize-y rounded-sm border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    onClick={() => void send()}
                    disabled={!draft.trim() || createReply.isPending}
                    className="bg-sol-gradient text-primary-foreground"
                  >
                    <Send className="size-4" />
                    {createReply.isPending ? "Sending…" : "Reply"}
                  </Button>
                </div>
                {createReply.error ? (
                  <p className="mt-2 text-xs text-destructive">{createReply.error.message}</p>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </ChatShell>
  );
}
