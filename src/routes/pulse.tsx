import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowLeft, Gauge, Radar, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";

import { getChainSnapshot, getLiveTokenPrices } from "@/lib/dashboard.functions";
import { ExplorerLookup } from "@/components/solchat/ExplorerLookup";
import { cn } from "@/lib/utils";
import { PublicHeader } from "@/components/solchat/PublicHeader";

export const Route = createFileRoute("/pulse")({
  head: () => ({
    meta: [
      { title: "Solana Pulse · Live network stats, fees and prices" },
      {
        name: "description",
        content:
          "A live Solana dashboard: transactions per second, epoch progress, priority fee rates and token prices, read straight from a QuickNode node.",
      },
      { property: "og:title", content: "Solana Pulse · Live network stats, fees and prices" },
      {
        property: "og:description",
        content:
          "Throughput, epoch progress, priority fees and token prices — refreshed live from the chain.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://solchat.live/pulse" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/pulse" }],
  }),
  component: PulsePage,
});

const usd = (value: number) =>
  value >= 1
    ? value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
    : `$${value.toPrecision(4)}`;

const compact = (value: number) =>
  value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });

function PulsePage() {
  const snapshot = useQuery({
    queryKey: ["chain-snapshot"],
    queryFn: () => getChainSnapshot(),
    refetchInterval: 15_000,
  });

  const priceFeed = useQuery({
    queryKey: ["token-prices"],
    queryFn: () => getLiveTokenPrices(),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });

  const prices = priceFeed.data?.prices ?? snapshot.data?.prices ?? [];
  const priceAge = useFreshness(priceFeed.data?.fetchedAt ?? null);
  const moves = usePriceMoves(prices);

  const data = snapshot.data;
  const pulse = data?.pulse;
  const fees = data?.fees;

  return (
    <main className="min-h-dvh overflow-y-auto sol-grid">
      <PublicHeader />
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <Link
              to="/"
              className="mb-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back
            </Link>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              <span className="text-sol-gradient">Solana Pulse</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Live network state read straight from the same node that powers Solscribe. Refreshes
              every 15 seconds.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-mint">
              <Activity className="size-3.5" />
              node linked
            </span>
            <button
              type="button"
              onClick={() => void snapshot.refetch()}
              className="flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
            >
              <RefreshCw className={cn("size-3.5", snapshot.isFetching && "animate-spin")} />
              refresh
            </button>
          </div>
        </header>

        {snapshot.isError ? (
          <p className="rounded-sm border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
            Live data is unavailable right now. Try refreshing in a moment.
          </p>
        ) : null}

        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat
            label="Transactions / sec"
            value={pulse?.transactionsPerSecond != null ? compact(pulse.transactionsPerSecond) : null}
            hint={pulse?.slotsPerSecond != null ? `${pulse.slotsPerSecond} slots/sec` : undefined}
          />
          <Stat
            label="Current slot"
            value={pulse?.slot != null ? pulse.slot.toLocaleString("en-US") : null}
            hint={pulse?.blockHeight != null ? `block ${compact(pulse.blockHeight)}` : undefined}
          />
          <Stat
            label="Circulating SOL"
            value={pulse?.circulatingSupplySol != null ? compact(pulse.circulatingSupplySol) : null}
            hint={
              pulse?.totalSupplySol != null ? `of ${compact(pulse.totalSupplySol)} total` : undefined
            }
          />
          <Stat
            label="Validator build"
            value={pulse?.coreVersion ?? null}
            hint={pulse ? "solana-core" : undefined}
          />
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <article className="rounded-sm border border-border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Radar className="size-4 text-primary" />
              Epoch progress
            </h2>
            {pulse ? (
              <>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-mono text-2xl">{pulse.epochProgressPercent}%</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    epoch {pulse.epoch}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-accent">
                  <div
                    className="h-full rounded-full bg-sol-gradient transition-[width] duration-700"
                    style={{ width: `${Math.min(100, Math.max(1, pulse.epochProgressPercent))}%` }}
                  />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  {pulse.slotsRemainingInEpoch.toLocaleString("en-US")} slots left before the next
                  epoch rolls over.
                </p>
              </>
            ) : (
              <Skeleton lines={3} />
            )}
          </article>

          <article className="rounded-sm border border-border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Gauge className="size-4 text-primary" />
              Priority fee rates
            </h2>
            {fees && fees.samples > 0 ? (
              <>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  <FeeCell label="Median" value={fees.medianMicroLamports} />
                  <FeeCell label="90th pct" value={fees.p90MicroLamports} />
                  <FeeCell label="Lowest" value={fees.minMicroLamports} />
                  <FeeCell label="Highest" value={fees.maxMicroLamports} />
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  Micro-lamports per compute unit across {fees.samples} recent slots.
                </p>
              </>
            ) : fees ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No fee bids in the recent slots — the network is at baseline pricing.
              </p>
            ) : (
              <Skeleton lines={3} />
            )}
          </article>
        </div>

        <ExplorerLookup className="mt-4" />

        <section className="mt-4 rounded-sm border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">Token prices</h2>
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <span
                className={cn(
                  "size-1.5 rounded-full bg-mint",
                  priceFeed.isFetching && "animate-ping",
                )}
              />
              live · {priceAge}
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {prices.map((token) => {
              const up = (token.change24hPercent ?? 0) >= 0;
              const move = moves[token.mint];
              return (
                <div
                  key={token.mint}
                  className="rounded-sm border border-border bg-background px-4 py-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm">{token.symbol}</span>
                    <span className="truncate text-xs text-muted-foreground">{token.name}</span>
                  </div>
                  <p
                    className={cn(
                      "mt-2 font-mono text-xl transition-colors duration-700",
                      move === "up" && "text-mint",
                      move === "down" && "text-destructive",
                    )}
                  >
                    {token.usdPrice != null ? usd(token.usdPrice) : "—"}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex items-center gap-1 font-mono text-xs",
                        token.change24hPercent == null
                          ? "text-muted-foreground"
                          : up
                            ? "text-mint"
                            : "text-destructive",
                      )}
                    >
                      {token.change24hPercent == null ? null : up ? (
                        <TrendingUp className="size-3.5" />
                      ) : (
                        <TrendingDown className="size-3.5" />
                      )}
                      {token.change24hPercent == null
                        ? "no quote"
                        : `${up ? "+" : ""}${token.change24hPercent.toFixed(2)}% 24h`}
                    </span>
                    {token.liquidityUsd != null ? (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        liq {compact(token.liquidityUsd)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {!data ? <Skeleton lines={4} /> : null}
          </div>
        </section>

        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {data ? `updated ${new Date(data.fetchedAt).toLocaleTimeString("en-US")}` : "loading…"}
        </p>
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | null;
  hint?: string | undefined;
}) {
  return (
    <div className="rounded-sm border border-border bg-card px-4 py-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 truncate font-mono text-xl sm:text-2xl">{value ?? "—"}</p>
      {hint ? <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function FeeCell({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 font-mono text-lg">
        {value != null ? value.toLocaleString("en-US") : "—"}
      </dd>
    </div>
  );
}

function Skeleton({ lines }: { lines: number }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="h-4 w-full animate-pulse rounded-sm bg-accent" />
      ))}
    </div>
  );
}

/** Human "x seconds ago" label that ticks on its own so the feed looks alive. */
function useFreshness(iso: string | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!iso) return "connecting…";
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 2) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.round(seconds / 60)}m ago`;
}

type Move = "up" | "down" | null;

/** Flags which prices moved on the latest poll, so the number can flash. */
function usePriceMoves(prices: { mint: string; usdPrice: number | null }[]) {
  const previous = useRef<Record<string, number>>({});
  const [moves, setMoves] = useState<Record<string, Move>>({});

  useEffect(() => {
    const next: Record<string, Move> = {};
    let changed = false;
    for (const token of prices) {
      if (token.usdPrice == null) continue;
      const before = previous.current[token.mint];
      if (before != null && before !== token.usdPrice) {
        next[token.mint] = token.usdPrice > before ? "up" : "down";
        changed = true;
      }
      previous.current[token.mint] = token.usdPrice;
    }
    if (!changed) return;
    setMoves(next);
    const id = setTimeout(() => setMoves({}), 1200);
    return () => clearTimeout(id);
  }, [prices]);

  return moves;
}
