import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUp, MessageSquare, Plus } from "lucide-react";

import { ChatShell } from "@/components/solchat/ChatShell";
import { Identicon } from "@/components/solchat/Identicon";
import { useProfiles } from "@/components/solchat/useSolChatData";
import { useCreatePost, useForumPosts, useTogglePostVote } from "@/components/solchat/useForumData";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/forum/")({
  head: () => ({
    meta: [
      { title: "Solana forum — SolChat" },
      {
        name: "description",
        content:
          "Ask questions, post answers and debate Solana with the SolChat community. Upvote the best takes and reply in threads.",
      },
      { property: "og:title", content: "Solana forum — SolChat" },
      {
        property: "og:description",
        content: "Questions, answers and discussions about Solana, ranked by community upvotes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForumIndex,
});

function ago(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

function ForumIndex() {
  const posts = useForumPosts();
  const profiles = useProfiles();
  const createPost = useCreatePost();
  const toggleVote = useTogglePostVote();
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  async function submit() {
    if (title.trim().length < 4) return;
    await createPost.mutateAsync({ title: title.trim(), body: body.trim() });
    setTitle("");
    setBody("");
    setComposing(false);
  }

  return (
    <ChatShell>
      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-3xl">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                Community
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-foreground sm:text-3xl">
                Solana <span className="text-sol-gradient">forum</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Questions, answers and long-form discussion — upvote what helps.
              </p>
            </div>
            <Button
              onClick={() => setComposing((open) => !open)}
              className="bg-sol-gradient text-primary-foreground"
            >
              <Plus className="size-4" />
              New post
            </Button>
          </header>

          {composing ? (
            <div className="mb-6 rounded-sm border border-border bg-card p-4">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="What's your question?"
                className="w-full rounded-sm border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
              />
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                placeholder="Add details, links, an address or a signature…"
                className="mt-2 w-full resize-y rounded-sm border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
              />
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => setComposing(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => void submit()}
                  disabled={title.trim().length < 4 || createPost.isPending}
                  className="bg-sol-gradient text-primary-foreground"
                >
                  {createPost.isPending ? "Posting…" : "Post"}
                </Button>
              </div>
              {createPost.error ? (
                <p className="mt-2 text-xs text-destructive">{createPost.error.message}</p>
              ) : null}
            </div>
          ) : null}

          {posts.isLoading ? (
            <p className="font-mono text-xs text-muted-foreground">Loading discussions…</p>
          ) : null}

          {posts.data?.length === 0 ? (
            <p className="rounded-sm border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No discussions yet — start the first one.
            </p>
          ) : null}

          <ul className="flex flex-col gap-2">
            {(posts.data ?? []).map((post) => {
              const author = profiles.data?.[post.author_id];
              const name = author?.display_name || author?.handle || "anon";
              return (
                <li
                  key={post.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-sm border border-border bg-card p-3 transition-colors hover:border-primary sm:p-4"
                >
                  <button
                    type="button"
                    onClick={() => toggleVote.mutate({ postId: post.id, voted: post.voted })}
                    aria-label={post.voted ? "Remove upvote" : "Upvote"}
                    className={cn(
                      "flex h-fit w-11 flex-col items-center gap-0.5 rounded-sm border border-border py-1.5 transition-colors hover:border-primary",
                      post.voted && "border-primary bg-accent",
                    )}
                  >
                    <ArrowUp
                      className={cn("size-4", post.voted ? "text-mint" : "text-muted-foreground")}
                    />
                    <span className="font-mono text-xs text-foreground">{post.votes}</span>
                  </button>
                  <div className="min-w-0">
                    <Link
                      to="/forum/$postId"
                      params={{ postId: post.id }}
                      className="block text-sm font-medium text-foreground hover:text-primary sm:text-base"
                    >
                      {post.title}
                    </Link>
                    {post.body ? (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground sm:text-sm">
                        {post.body}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                      <Identicon id={post.author_id} label={name} size={16} />
                      <span className="truncate">{name}</span>
                      <span>·</span>
                      <span>{ago(post.created_at)}</span>
                      <span className="ml-auto flex items-center gap-1">
                        <MessageSquare className="size-3" />
                        {post.replyCount}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </ChatShell>
  );
}
