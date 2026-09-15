import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight, Coins, Wallet } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChatShell } from "@/components/solchat/ChatShell";
import { ExplorerLink } from "@/components/solchat/ChainText";
import { getMyTokenActivity, getMyTokenWallet } from "@/lib/tokenpay.functions";
import { SOLCHAT_LINKS, SOLCHAT_TOKEN } from "@/lib/token";
import { shortAddress } from "@/lib/solchat";

export const Route = createFileRoute("/_authenticated/token-wallet")({
  head: () => ({
    meta: [
      { title: `${SOLCHAT_TOKEN.symbol} wallet — SolChat` },
      {
        name: "description",
        content:
          "Your live $SOLCHAT and SOL balance, recent token transfers and a balance chart, read straight from Solana.",
      },
      { property: "og:title", content: `${SOLCHAT_TOKEN.symbol} wallet — SolChat` },
      {
        property: "og:description",
        content: "Your live $SOLCHAT balance, recent transfers and a balance chart.",
      },
    ],
  }),
  component: TokenWalletPage,
});

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function when(iso: string | null) {
  if (!iso) return "pending";
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TokenWalletPage() {
  const loadWallet = useServerFn(getMyTokenWallet);
  const loadActivity = useServerFn(getMyTokenActivity);

  const wallet = useQuery({
    queryKey: ["token-wallet"],
    queryFn: () => loadWallet(),
    refetchInterval: 60_000,
  });
  const activity = useQuery({
    queryKey: ["token-activity"],
    queryFn: () => loadActivity(),
    refetchInterval: 120_000,
  });

  const linked = wallet.data?.linked ? wallet.data : null;
  const chart = (activity.data?.balanceSeries ?? []).map((point) => ({
    label: new Date(point.time).toLocaleDateString([], { month: "short", day: "numeric" }),
    balance: point.balance,
  }));

  return (
    <ChatShell>
      <section className="sol-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-sol-gradient">
              <Coins className="size-4 text-primary-foreground" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                {SOLCHAT_TOKEN.symbol} wallet
              </h1>
              <p className="text-xs text-muted-foreground">
                Balances and transfers, live from Solana.
              </p>
            </div>
          </div>

          {!linked ? (
            <div className="mt-8 rounded-sm border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                Link a Solana wallet to see your {SOLCHAT_TOKEN.symbol} balance and history.
              </p>
              <Link
                to="/wallet"
                className="mt-4 inline-flex items-center gap-2 rounded-sm bg-sol-gradient px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                <Wallet className="size-4" />
                Link a wallet
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-sm border border-border bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-mint">
                    {SOLCHAT_TOKEN.symbol}
                  </p>
                  <p className="mt-1.5 font-display text-xl font-semibold">
                    {numberFormat.format(linked.tokenBalance)}
                  </p>
                  {linked.tokenPriceUsd ? (
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {usdFormat.format(linked.tokenBalance * linked.tokenPriceUsd)}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-sm border border-border bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    SOL
                  </p>
                  <p className="mt-1.5 font-display text-xl font-semibold">
                    {numberFormat.format(linked.solBalance)}
                  </p>
                  {linked.solPriceUsd ? (
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {usdFormat.format(linked.solBalance * linked.solPriceUsd)}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-sm border border-border bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    wallet
                  </p>
                  <ExplorerLink
                    value={linked.address}
                    className="mt-1.5 block font-mono text-sm text-primary hover:text-mint"
                  >
                    {shortAddress(linked.address, 6)}
                  </ExplorerLink>
                  <a
                    href={SOLCHAT_LINKS.jupiter}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block font-mono text-[11px] text-muted-foreground underline decoration-dotted hover:text-foreground"
                  >
                    swap on Jupiter
                  </a>
                </div>
              </div>

              <div className="mt-8 rounded-sm border border-border bg-card p-5">
                <h2 className="font-display text-sm font-semibold">Balance over time</h2>
                {chart.length < 2 ? (
                  <p className="mt-3 font-mono text-xs text-muted-foreground">
                    Not enough transfers yet to draw a chart.
                  </p>
                ) : (
                  <div className="mt-4 h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chart}>
                        <defs>
                          <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
                            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                        <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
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
                          dataKey="balance"
                          stroke="hsl(var(--primary))"
                          fill="url(#balanceFill)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <h2 className="mt-8 font-display text-sm font-semibold">Recent transfers</h2>
              {activity.isLoading ? (
                <p className="mt-3 font-mono text-xs text-muted-foreground">Reading the chain…</p>
              ) : (activity.data?.entries.length ?? 0) === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No {SOLCHAT_TOKEN.symbol} movements yet. Claim from the faucet or swap some SOL to
                  get started.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-1.5">
                  {activity.data!.entries.map((entry) => (
                    <li
                      key={entry.signature}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-sm border border-border bg-card px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <ExplorerLink
                          value={entry.signature}
                          kind="tx"
                          className="font-mono text-xs text-primary hover:text-mint"
                        >
                          {shortAddress(entry.signature, 6)}
                        </ExplorerLink>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {when(entry.time)}
                          {entry.failed ? " · failed" : ""}
                        </p>
                      </div>
                      <span
                        className={`flex shrink-0 items-center gap-1 font-mono text-xs ${
                          entry.changeTokens >= 0 ? "text-mint" : "text-destructive"
                        }`}
                      >
                        {entry.changeTokens >= 0 ? (
                          <ArrowDownRight className="size-3" />
                        ) : (
                          <ArrowUpRight className="size-3" />
                        )}
                        {numberFormat.format(Math.abs(entry.changeTokens))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    </ChatShell>
  );
}
