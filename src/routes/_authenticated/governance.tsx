import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Landmark, Loader2, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ChatShell } from "@/components/solchat/ChatShell";
import { StakingPanel } from "@/components/solchat/StakingPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  castVote,
  createProposal,
  listProposals,
  withdrawProposal,
} from "@/lib/governance.functions";
import { SOLCHAT_TOKEN } from "@/lib/token";

export const Route = createFileRoute("/_authenticated/governance")({
  head: () => ({
    meta: [
      { title: "Governance — SolChat" },
      {
        name: "description",
        content:
          "Post proposals and vote on what SolChat builds next, weighted by the $SOLCHAT you hold.",
      },
      { property: "og:title", content: "Governance — SolChat" },
      {
        property: "og:description",
        content: "Community proposals and balance-weighted voting for $SOLCHAT holders.",
      },
    ],
  }),
  component: GovernancePage,
});

const weightFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function closesIn(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "closed";
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  return days > 0 ? `closes in ${days}d ${hours}h` : `closes in ${hours}h`;
}

function GovernancePage() {
  const queryClient = useQueryClient();
  const fetchProposals = useServerFn(listProposals);
  const submitProposal = useServerFn(createProposal);
  const vote = useServerFn(castVote);
  const withdraw = useServerFn(withdrawProposal);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [days, setDays] = useState("7");

  const proposals = useQuery({
    queryKey: ["governance-proposals"],
    queryFn: () => fetchProposals(),
    refetchInterval: 30_000,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["governance-proposals"] });

  const create = useMutation({
    mutationFn: () =>
      submitProposal({
        data: { title: title.trim(), body: body.trim(), days: Number(days) || 7 },
      }),
    onSuccess: () => {
      setTitle("");
      setBody("");
      toast.success("Proposal posted.");
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const decide = useMutation({
    mutationFn: (input: { proposalId: string; choice: "yes" | "no" }) => vote({ data: input }),
    onSuccess: (result) => {
      toast.success(`Vote recorded with ${weightFormat.format(result.weight)} ${SOLCHAT_TOKEN.symbol}.`);
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => withdraw({ data: { id } }),
    onSuccess: () => {
      toast.success("Proposal withdrawn.");
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <ChatShell>
      <section className="sol-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-sol-gradient">
              <Landmark className="size-4 text-primary-foreground" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                Governance
              </h1>
              <p className="text-xs text-muted-foreground">
                One vote per member per proposal, weighted by your {SOLCHAT_TOKEN.symbol} balance
                when you vote.
              </p>
            </div>
          </div>

          <StakingPanel />

          <div className="mt-6 rounded-sm border border-border bg-card p-4">
            <h2 className="font-display text-sm font-semibold">Open a proposal</h2>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What should SolChat do?"
              maxLength={140}
              className="mt-3"
            />
            <Textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Explain the change and why it matters."
              rows={4}
              maxLength={4000}
              className="mt-2 resize-none"
            />
            <div className="mt-2 flex items-center gap-2">
              <Input
                value={days}
                onChange={(event) => setDays(event.target.value)}
                inputMode="numeric"
                className="h-9 w-24 font-mono text-sm"
                aria-label="Days open for voting"
              />
              <span className="font-mono text-[11px] text-muted-foreground">days open</span>
              <Button
                type="button"
                size="sm"
                className="ml-auto h-9 bg-sol-gradient text-primary-foreground"
                disabled={create.isPending || title.trim().length < 6 || body.trim().length < 10}
                onClick={() => create.mutate()}
              >
                {create.isPending ? <Loader2 className="size-4 animate-spin" /> : "Post proposal"}
              </Button>
            </div>
          </div>

          {proposals.isLoading ? (
            <p className="mt-8 font-mono text-xs text-muted-foreground">Loading proposals…</p>
          ) : (proposals.data?.length ?? 0) === 0 ? (
            <p className="mt-8 text-sm text-muted-foreground">
              No proposals yet — be the first to open one.
            </p>
          ) : (
            <ul className="mt-8 flex flex-col gap-3">
              {proposals.data!.map((proposal) => {
                const total = proposal.yesWeight + proposal.noWeight;
                const yesPercent = total > 0 ? Math.round((proposal.yesWeight / total) * 100) : 0;
                const open = new Date(proposal.closesAt).getTime() > Date.now();
                return (
                  <li key={proposal.id} className="rounded-sm border border-border bg-card p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-base font-semibold text-foreground">
                          {proposal.title}
                        </h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                          {proposal.body}
                        </p>
                      </div>
                      {proposal.mine ? (
                        <button
                          type="button"
                          onClick={() => remove.mutate(proposal.id)}
                          aria-label="Withdraw proposal"
                          className="shrink-0 rounded-sm border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface">
                      <div className="h-full bg-sol-gradient" style={{ width: `${yesPercent}%` }} />
                    </div>
                    <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                      {weightFormat.format(proposal.yesWeight)} for ·{" "}
                      {weightFormat.format(proposal.noWeight)} against · {proposal.voters} voter
                      {proposal.voters === 1 ? "" : "s"} · {closesIn(proposal.closesAt)}
                    </p>

                    {proposal.myChoice ? (
                      <p className="mt-3 font-mono text-[11px] text-mint">
                        You voted {proposal.myChoice}.
                      </p>
                    ) : open ? (
                      <div className="mt-3 flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 bg-sol-gradient text-primary-foreground"
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ proposalId: proposal.id, choice: "yes" })}
                        >
                          <ThumbsUp className="size-3.5" />
                          For
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8"
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ proposalId: proposal.id, choice: "no" })}
                        >
                          <ThumbsDown className="size-3.5" />
                          Against
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                        Voting closed.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </ChatShell>
  );
}
