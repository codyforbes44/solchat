import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CircleDot, Clock, Map as MapIcon } from "lucide-react";

import {
  ROADMAP,
  countdown,
  firstOpenMilestone,
  progressFor,
  statusFor,
  type MilestoneStatus,
} from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import { PublicHeader } from "@/components/solchat/PublicHeader";
import { TokenCard } from "@/components/solchat/TokenCard";

export const Route = createFileRoute("/roadmap")({
  head: () => ({
    meta: [
      { title: "$SOLCHAT roadmap · What's shipping next on Solana" },
      {
        name: "description",
        content:
          "The $SOLCHAT roadmap: wallet-native chat, on-chain intelligence, token utility, in-chat swaps and community governance — with a live countdown to the next milestone.",
      },
      { property: "og:title", content: "$SOLCHAT roadmap · What's shipping next on Solana" },
      {
        property: "og:description",
        content:
          "Phase by phase: token-gated rooms, tipping, in-chat swaps and governance — with a live countdown to what's next.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://solchat.live/roadmap" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/roadmap" }],
  }),
  component: RoadmapPage,
});

const statusLabel: Record<MilestoneStatus, string> = {
  shipped: "shipped",
  building: "in progress",
  next: "up next",
  planned: "planned",
};

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function RoadmapPage() {
  const now = useNow();
  const open = firstOpenMilestone(now);
  const progress = progressFor(now);
  const left = open ? countdown(open.target, now) : null;

  return (
    <main className="min-h-dvh bg-background sol-grid">
      <PublicHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to SolChat
        </Link>

        <header className="mt-6 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-sol-gradient">
            <MapIcon className="size-5 text-primary-foreground" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              <span className="text-sol-gradient">$SOLCHAT</span> roadmap
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              What we're building on Solana, phase by phase. Targets, not promises.
            </p>
          </div>
        </header>

        <TokenCard className="mt-8" />

        <section className="mt-8 rounded-sm border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-mint">
              <span className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-mint align-middle" />
              up next
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {progress.shipped}/{progress.total} phases delivered
            </p>
          </div>

          {open ? (
            <>
              <h2 className="mt-2 font-display text-lg font-semibold text-foreground">
                {open.phase} · {open.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{open.summary}</p>
              {left ? (
                <div className="mt-4 grid grid-cols-4 gap-2">
                  {[
                    { label: "days", value: left.days },
                    { label: "hrs", value: left.hours },
                    { label: "min", value: left.minutes },
                    { label: "sec", value: left.seconds },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="rounded-sm border border-border bg-surface/60 px-2 py-2 text-center"
                    >
                      <p className="font-mono text-lg font-semibold text-foreground">
                        {String(unit.value).padStart(2, "0")}
                      </p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                        {unit.label}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
              <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <Clock className="size-3" />
                target {open.window}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Every phase on this roadmap has shipped. New milestones land here as we plan them.
            </p>
          )}

          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface">
            <div className="h-full bg-sol-gradient" style={{ width: `${progress.percent}%` }} />
          </div>
        </section>

        <ol className="mt-10 flex flex-col">
          {ROADMAP.map((milestone, index) => {
            const status = statusFor(milestone, now, open?.id ?? null);
            const isLast = index === ROADMAP.length - 1;
            return (
              <li key={milestone.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full border",
                      status === "shipped"
                        ? "border-mint bg-mint/15 text-mint"
                        : status === "building"
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {status === "shipped" ? (
                      <Check className="size-3.5" />
                    ) : (
                      <CircleDot className="size-3.5" />
                    )}
                  </span>
                  {isLast ? null : <span className="w-px flex-1 bg-border" />}
                </div>

                <article className={cn("min-w-0", isLast ? "pb-2" : "pb-8")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {milestone.phase} · {milestone.window}
                    </span>
                    <span
                      className={cn(
                        "rounded-sm border px-1.5 font-mono text-[10px] uppercase tracking-widest",
                        status === "shipped"
                          ? "border-mint/50 text-mint"
                          : status === "building"
                            ? "border-primary/60 text-primary"
                            : "border-border text-muted-foreground",
                      )}
                    >
                      {statusLabel[status]}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-base font-semibold text-foreground sm:text-lg">
                    {milestone.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{milestone.summary}</p>
                  <ul className="mt-3 flex flex-col gap-1.5">
                    {milestone.items.map((item) => (
                      <li key={item} className="flex gap-2 text-sm text-foreground/85">
                        <span
                          className={cn(
                            "mt-1.5 size-1.5 shrink-0 rounded-full",
                            status === "shipped" ? "bg-mint" : "bg-primary/70",
                          )}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            );
          })}
        </ol>

        <p className="mt-6 font-mono text-[11px] text-muted-foreground">
          Live as of {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · this page
          re-checks itself every second.
        </p>
      </div>
    </main>
  );
}
