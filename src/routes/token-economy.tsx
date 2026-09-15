import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Coins, Flame, Gauge, Sparkles, Users, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PublicHeader } from "@/components/solchat/PublicHeader";
import { getTokenEconomy } from "@/lib/tokeneconomy.functions";
import { SOLCHAT_TOKEN } from "@/lib/token";

export const Route = createFileRoute("/token-economy")({
  head: () => ({
    meta: [
      { title: "$SOLCHAT token economy — supply, circulation, burn rate" },
      {
        name: "description",
        content:
          "Live $SOLCHAT economy: total supply, circulating supply, daily minting and burn rates, holders and market value, read straight from Solana.",
      },
      { property: "og:title", content: "$SOLCHAT token economy dashboard" },
      {
        property: "og:description",
        content:
          "Total and circulating supply, daily mint and burn rates, holders and market value for $SOLCHAT.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://solchat.live/token-economy" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/token-economy" }],
  }),
  component: TokenEconomyPage,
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

function TokenEconomyPage() {
  const economy = useQuery({
    queryKey: ["token-economy"],
    queryFn: () => getTokenEconomy(),
    refetchInterval: 60_000,
  });

  const data = economy.data;
  const chart = (data?.days ?? []).map((day) => ({
    date: day.date.slice(5),
    circulating: day.circulatingSupply,
    burned: day.burned,
    minted: day.minted,
  }));

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          to="/token"
          className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          back to the token page
        </Link>

        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight md:text-5xl">
          <span className="text-sol-gradient">{SOLCHAT_TOKEN.symbol}</span> token economy
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          Supply, circulation and how fast tokens are leaving supply. Nothing can ever be minted —
          the launch supply is fixed — so the mint rate stays at zero and the only movement is
          burning. Circulating supply leaves out the tokens held in the project's faucet wallet.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat
            icon={Coins}
            label="Total supply"
            value={
              data?.totalSupply === null || data === undefined
                ? "—"
                : numberFormat.format(data.totalSupply)
            }
            hint={`launched with ${numberFormat.format(data?.launchSupply ?? 1_000_000_000)}`}
          />
          <Stat
            icon={Wallet}
            label="Circulating supply"
            value={
              data?.circulatingSupply === null || data === undefined
                ? "—"
                : numberFormat.format(data.circulatingSupply)
            }
            hint={
              data?.treasuryHeld
                ? `${numberFormat.format(data.treasuryHeld)} held for the drip`
                : "nothing held back yet"
            }
          />
          <Stat
            icon={Flame}
            label="Burned in total"
            value={
              data?.burnedTotal === null || data === undefined
                ? "—"
                : numberFormat.format(data.burnedTotal)
            }
            hint="gone for good"
          />
          <Stat
            icon={Sparkles}
            label="Minting per day"
            value={`${numberFormat.format(data?.mintPerDay ?? 0)}`}
            hint="fixed supply — no new tokens, ever"
          />
          <Stat
            icon={Flame}
            label="Burning per day"
            value={
              data?.burnPerDay === null || data === undefined
                ? "—"
                : numberFormat.format(data.burnPerDay)
            }
            hint={
              data?.burnLast24h === null || data?.burnLast24h === undefined
                ? "average across recorded days"
                : `${numberFormat.format(data.burnLast24h)} on the latest reading`
            }
          />
          <Stat
            icon={Gauge}
            label="Market value"
            value={money(data?.marketCapUsd ?? null)}
            hint={data?.priceUsd ? `${money(data.priceUsd)} per token` : "price unavailable"}
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stat
            icon={Users}
            label="Holders"
            value={
              data?.holders === null || data?.holders === undefined
                ? "—"
                : numberFormat.format(data.holders)
            }
            hint="wallets holding the token"
          />
          <Stat
            icon={Coins}
            label="Readings recorded"
            value={numberFormat.format(data?.days.length ?? 0)}
            hint="one a day, building up over time"
          />
        </div>

        <section className="mt-12">
          <h2 className="font-display text-lg font-semibold">Circulating supply</h2>
          <div className="mt-4 h-64 rounded-sm border border-border bg-card p-4">
            {chart.length < 2 ? (
              <p className="grid h-full place-items-center text-center text-sm text-muted-foreground">
                Not enough history yet — a reading is recorded each day, so this chart fills in over
                time.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickFormatter={(value: number) => numberFormat.format(value)}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                    formatter={(value: number) => numberFormat.format(value)}
                  />
                  <Line
                    type="monotone"
                    dataKey="circulating"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold">Burned each day</h2>
          <div className="mt-4 h-64 rounded-sm border border-border bg-card p-4">
            {chart.length < 2 ? (
              <p className="grid h-full place-items-center text-center text-sm text-muted-foreground">
                Daily burn appears once there are at least two readings to compare.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickFormatter={(value: number) => numberFormat.format(value)}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                    formatter={(value: number) => numberFormat.format(value)}
                  />
                  <Bar dataKey="burned" fill="hsl(var(--mint))" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Figures update every minute from Solana and market data.
            {data ? ` Last read ${new Date(data.fetchedAt).toLocaleTimeString()}.` : ""}
          </p>
        </section>
      </main>
    </div>
  );
}
