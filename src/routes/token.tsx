import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coins, Flame, Gauge, Users, Wallet } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PublicHeader } from "@/components/solchat/PublicHeader";
import { TokenCard } from "@/components/solchat/TokenCard";
import { getTokenStats } from "@/lib/tokenstats.functions";
import { SOLCHAT_TOKEN } from "@/lib/token";
import { shortAddress } from "@/lib/solchat";
import { explorerUrl } from "@/lib/explorer";

export const Route = createFileRoute("/token")({
  head: () => ({
    meta: [
      { title: "$SOLCHAT token — supply, burns and in-chat uses" },
      {
        name: "description",
        content:
          "How $SOLCHAT works: a fixed one-billion supply from pump.fun, burns, holders, live price and everything the token does inside SolChat.",
      },
      { property: "og:title", content: "$SOLCHAT token — supply, burns and in-chat uses" },
      {
        property: "og:description",
        content:
          "Fixed supply, live holders and price, plus tipping, swaps and governance inside SolChat.",
      },
      { property: "og:url", content: "https://solchat.live/token" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/token" }],
  }),
  component: TokenPage,
});

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function money(value: number | null) {
  if (value === null) return "—";
  return value >= 1
    ? value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
    : `$${value.toPrecision(4)}`;
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Coins;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" />
        {label}
      </p>
      <p className="mt-2 font-display text-xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function TokenPage() {
  const stats = useQuery({
    queryKey: ["token-stats"],
    queryFn: () => getTokenStats(),
    refetchInterval: 60_000,
  });

  const data = stats.data;
  const chart = (data?.history ?? []).map((point) => ({
    date: point.date.slice(5),
    supply: point.circulatingSupply,
    burned: point.burnedSupply,
  }));

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
          the token behind the chat
        </p>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight md:text-5xl">
          <span className="text-sol-gradient">{SOLCHAT_TOKEN.symbol}</span> — how it's made and
          what it does
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {SOLCHAT_TOKEN.symbol} launched on pump.fun with a fixed supply of one billion. No new
          tokens can ever be created — not by the team, not by anyone — so the only way the supply
          moves is down, when tokens are burned. Everything below is read live from Solana.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            icon={Coins}
            label="Supply now"
            value={data?.totalSupply === null || data === undefined ? "—" : numberFormat.format(data.totalSupply)}
            hint={`launched with ${numberFormat.format(data?.launchSupply ?? 1_000_000_000)}`}
          />
          <Stat
            icon={Flame}
            label="Burned"
            value={data?.burnedSupply === null || data === undefined ? "—" : numberFormat.format(data.burnedSupply)}
            hint="permanently removed from supply"
          />
          <Stat
            icon={Users}
            label="Holders"
            value={data?.holders === null || data?.holders === undefined ? "—" : numberFormat.format(data.holders)}
            hint="wallets holding the token"
          />
          <Stat
            icon={Gauge}
            label="Price"
            value={money(data?.priceUsd ?? null)}
            hint={data?.marketCapUsd ? `market cap ${money(data.marketCapUsd)}` : "live from Jupiter"}
          />
        </div>

        <section className="mt-10 rounded-sm border border-border bg-card p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">Supply history</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            One reading a day, recorded automatically. The chart fills in as the days pass.
          </p>
          {chart.length < 2 ? (
            <p className="mt-6 font-mono text-xs text-muted-foreground">
              Not enough history yet — the first readings are being collected now.
            </p>
          ) : (
            <div className="mt-6 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="supplyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={(value: number) => `${Math.round(value / 1_000_000)}M`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                    formatter={(value: number) => numberFormat.format(value)}
                  />
                  <Area
                    type="monotone"
                    dataKey="supply"
                    stroke="hsl(var(--primary))"
                    fill="url(#supplyFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <section className="rounded-sm border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold">Minting and burning</h2>
            <ul className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
              <li>
                <span className="text-foreground">Minted once.</span> The full one-billion supply
                was created at launch on pump.fun and the mint authority is gone, so no more can
                appear.
              </li>
              <li>
                <span className="text-foreground">Burned, never re-issued.</span> Tokens sent to a
                burn address leave the supply for good; the counter above tracks the difference.
              </li>
              <li>
                <span className="text-foreground">Liquidity on the open market.</span> Trading
                happens on pump.fun and through Jupiter, the same route SolChat's in-chat swap
                uses.
              </li>
            </ul>
          </section>

          <section className="rounded-sm border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold">What it does in chat</h2>
            <ul className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
              <li>
                <span className="text-foreground">Send it in a message.</span> Any member with a
                linked wallet can be paid straight from a room, and the transfer posts with its
                transaction link.
              </li>
              <li>
                <span className="text-foreground">Swap without leaving.</span> SOL to{" "}
                {SOLCHAT_TOKEN.symbol} and back, routed through Jupiter beside the conversation.
              </li>
              <li>
                <span className="text-foreground">Vote with your balance.</span> Governance
                proposals are weighted by how much {SOLCHAT_TOKEN.symbol} you hold when you vote.
              </li>
              <li>
                <span className="text-foreground">Start for free.</span> The homepage faucet drips
                a starter amount so anyone can try it.
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/"
                hash="faucet"
                className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <Coins className="size-4 text-mint" />
                Claim from the faucet
              </Link>
              <Link
                to="/token-wallet"
                className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <Wallet className="size-4 text-primary" />
                Your token wallet
              </Link>
              <Link
                to="/token-economy"
                className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <Gauge className="size-4 text-mint" />
                Token economy dashboard
              </Link>
            </div>
          </section>
        </div>

        {data?.topHolders.length ? (
          <section className="mt-10 rounded-sm border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold">Largest holders</h2>
            <ul className="mt-4 flex flex-col gap-1.5">
              {data.topHolders.map((holder) => (
                <li
                  key={holder.tokenAccount}
                  className="flex items-center justify-between gap-3 rounded-sm border border-border bg-surface/50 px-3 py-2"
                >
                  <a
                    href={explorerUrl("address", holder.tokenAccount)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="font-mono text-xs text-primary hover:text-mint"
                  >
                    {shortAddress(holder.tokenAccount, 6)}
                  </a>
                  <span className="font-mono text-xs text-muted-foreground">
                    {numberFormat.format(holder.amount)}
                    {holder.sharePercent !== null ? ` · ${holder.sharePercent}%` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <TokenCard className="mt-10" />
      </main>
    </div>
  );
}
