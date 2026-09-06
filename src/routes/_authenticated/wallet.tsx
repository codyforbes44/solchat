import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Coins, RefreshCw, Wallet } from "lucide-react";

import { ChatShell } from "@/components/solchat/ChatShell";
import { ExplorerLink } from "@/components/solchat/ChainText";
import { getMyWalletSnapshot } from "@/lib/wallet.functions";
import { shortAddress } from "@/lib/solchat";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [
      { title: "Your wallet — SolChat" },
      {
        name: "description",
        content:
          "See your linked Solana wallet in SolChat: live SOL balance, token holdings and your most recent transactions.",
      },
      { property: "og:title", content: "Your wallet — SolChat" },
      {
        property: "og:description",
        content: "Live SOL balance, token holdings and recent transactions for your linked wallet.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

const usd = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "—"
    : value.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: value < 1 ? 6 : 2,
      });

const amount = (value: number | null) =>
  value === null
    ? "—"
    : value.toLocaleString("en-US", { maximumFractionDigits: value < 1 ? 6 : 4 });

function when(iso: string | null) {
  if (!iso) return "unknown time";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function WalletPage() {
  const fetchSnapshot = useServerFn(getMyWalletSnapshot);
  const snapshot = useQuery({
    queryKey: ["wallet-snapshot"],
    queryFn: () => fetchSnapshot({}),
    refetchInterval: 30_000,
  });

  const data = snapshot.data;
  const solValue =
    data?.linked && data.solPriceUsd !== null ? data.balanceSol * data.solPriceUsd : null;
  const tokenValue = data?.linked
    ? data.holdings.reduce((total, holding) => total + (holding.valueUsd ?? 0), 0)
    : 0;

  return (
    <ChatShell>
      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
                <Activity className="size-3.5" />
                node linked
              </p>
              <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Your wallet
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Read live from the chain every 30 seconds.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void snapshot.refetch()}
              disabled={snapshot.isFetching}
              className="gap-2"
            >
              <RefreshCw className={cn("size-3.5", snapshot.isFetching && "animate-spin")} />
              Refresh
            </Button>
          </header>

          {snapshot.isLoading ? (
            <p className="mt-10 font-mono text-xs text-muted-foreground">Reading the chain…</p>
          ) : snapshot.isError ? (
            <p className="mt-10 rounded-sm border border-border bg-card p-4 text-sm text-muted-foreground">
              Couldn't reach the node just now. Try refreshing in a moment.
            </p>
          ) : !data?.linked ? (
            <div className="mt-10 rounded-sm border border-border bg-card p-6">
              <Wallet className="size-5 text-primary" />
              <h2 className="mt-3 font-display text-lg font-semibold">No wallet linked yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Link a Solana wallet by signing a message, and your balance, tokens and recent
                transactions will show up here.
              </p>
              <Link
                to="/settings"
                className="mt-5 inline-flex items-center gap-2 rounded-sm bg-sol-gradient px-3 py-2 text-sm font-medium text-primary-foreground"
              >
                <Wallet className="size-4" />
                Link a wallet
              </Link>
            </div>
          ) : (
            <>
              <section className="mt-8 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-3">
                <div className="bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    SOL balance
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold text-sol-gradient">
                    {amount(data.balanceSol)}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{usd(solValue)}</p>
                </div>
                <div className="bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Token value
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold">
                    {tokenValue > 0 ? usd(tokenValue) : "—"}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {data.holdings.length} token account{data.holdings.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="bg-card p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Address
                  </p>
                  <ExplorerLink
                    value={data.address}
                    className="mt-2 inline-block font-mono text-sm text-primary transition-colors hover:text-mint"
                  >
                    {shortAddress(data.address)}
                  </ExplorerLink>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    SOL at {usd(data.solPriceUsd)}
                  </p>
                </div>
              </section>

              <section className="mt-10">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Coins className="size-4 text-primary" />
                  Token holdings
                </h2>
                {data.holdings.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No SPL tokens in this wallet.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-px overflow-hidden rounded-sm border border-border bg-border">
                    {data.holdings.map((holding) => (
                      <li
                        key={holding.mint}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-card px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold">
                            {holding.symbol ?? "Unknown token"}
                          </p>
                          <ExplorerLink
                            value={holding.mint}
                            className="font-mono text-[11px] text-muted-foreground transition-colors hover:text-primary"
                          >
                            {shortAddress(holding.mint)}
                          </ExplorerLink>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm text-foreground">
                            {amount(holding.amount)}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {holding.valueUsd !== null ? usd(holding.valueUsd) : "no quote"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="mt-10 pb-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Activity className="size-4 text-primary" />
                  Recent transactions
                </h2>
                {data.activity.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No transactions found for this wallet yet.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-px overflow-hidden rounded-sm border border-border bg-border">
                    {data.activity.map((entry) => (
                      <li
                        key={entry.signature}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-card px-4 py-3"
                      >
                        <div className="min-w-0">
                          <ExplorerLink
                            value={entry.signature}
                            kind="tx"
                            className="font-mono text-sm text-primary transition-colors hover:text-mint"
                          >
                            {shortAddress(entry.signature)}
                          </ExplorerLink>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {when(entry.time)} · slot {entry.slot.toLocaleString("en-US")}
                            {entry.memo ? ` · ${entry.memo}` : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                            entry.failed
                              ? "border-destructive/50 text-destructive"
                              : "border-border text-mint",
                          )}
                        >
                          {entry.failed ? "failed" : "ok"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </ChatShell>
  );
}
