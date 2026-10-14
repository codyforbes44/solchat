import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowLeft, Coins, RefreshCw, Search, Wallet } from "lucide-react";
import { z } from "zod";

import { ExplorerLink } from "@/components/solchat/ChainText";
import { lookupAccount, lookupTransaction } from "@/lib/explorer.functions";
import { shortAddress } from "@/lib/solchat";
import { EXPLORER_HOME, refKind } from "@/lib/explorer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PublicHeader } from "@/components/solchat/PublicHeader";

const searchSchema = z.object({
  address: z.string().trim().max(64).optional(),
  tx: z.string().trim().max(100).optional(),
});

export const Route = createFileRoute("/explorer")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Wallet explorer · Look up any Solana address" },
      {
        name: "description",
        content:
          "Paste any Solana wallet address to see its live SOL balance, token holdings and most recent transactions, read straight from the chain.",
      },
      { property: "og:title", content: "Wallet explorer · Look up any Solana address" },
      {
        property: "og:description",
        content: "Live SOL balance, token holdings and recent transactions for any Solana address.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://solchat.live/explorer" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/explorer" }],
  }),
  component: ExplorerPage,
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

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function ExplorerPage() {
  const { address, tx } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [draft, setDraft] = useState(address ?? tx ?? "");

  useEffect(() => {
    setDraft(address ?? tx ?? "");
  }, [address, tx]);

  const query = address ?? "";
  const valid = BASE58.test(query);
  const fetchAccount = useServerFn(lookupAccount);

  const snapshot = useQuery({
    queryKey: ["explorer-account", query],
    queryFn: () => fetchAccount({ data: { address: query } }),
    enabled: valid && !tx,
    refetchInterval: 30_000,
    retry: false,
  });

  const data = snapshot.data;
  const solValue = data && data.solPriceUsd !== null ? data.balanceSol * data.solPriceUsd : null;
  const tokenValue = data
    ? data.holdings.reduce((total, holding) => total + (holding.valueUsd ?? 0), 0)
    : 0;

  return (
    <main className="sol-grid min-h-screen bg-background">
      <PublicHeader />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to SolChat
        </Link>

        <header className="mt-6">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
            <Activity className="size-3.5" />
            live from the chain
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Wallet <span className="text-sol-gradient">explorer</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
            Paste a Solana address to see its balance, token holdings and recent transactions. No
            account needed.
          </p>
        </header>

        <form
          className="mt-6 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            const next = draft.trim();
            const kind = next ? refKind(next) : null;
            void navigate({
              search: !next ? {} : kind === "tx" ? { tx: next } : { address: next },
            });
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Wallet, token address or transaction signature…"
            aria-label="Solana address or transaction signature"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-sm border border-border bg-card px-3 py-2.5 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary sm:text-sm"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm bg-sol-gradient px-4 py-2.5 font-mono text-[11px] uppercase tracking-widest text-primary-foreground"
          >
            <Search className="size-3.5" />
            Look up
          </button>
        </form>

        {tx ? (
          <TransactionView signature={tx} />
        ) : !query ? (
          <p className="mt-10 rounded-sm border border-border bg-card p-5 text-sm text-muted-foreground">
            Nothing to show yet — paste an address above to get started.
          </p>
        ) : !valid ? (
          <p className="mt-10 rounded-sm border border-border bg-card p-5 text-sm text-muted-foreground">
            That doesn't look like a Solana address. They're 32–44 characters of letters and
            numbers.
          </p>
        ) : snapshot.isLoading ? (
          <p className="mt-10 font-mono text-xs text-muted-foreground">Reading the chain…</p>
        ) : snapshot.isError ? (
          <div className="mt-10 rounded-sm border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">
              Couldn't read that address just now. Check it and try again.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 gap-2"
              onClick={() => void snapshot.refetch()}
            >
              <RefreshCw className="size-3.5" />
              Try again
            </Button>
          </div>
        ) : data ? (
          <>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] text-muted-foreground">
                {data.exists ? (data.isProgram ? "program account" : "account found") : "empty account"}
                {data.accountType ? ` · ${data.accountType}` : ""}
              </p>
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
            </div>

            <section className="mt-3 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-3">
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

            {data.mint ? (
              <section className="mt-10">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Coins className="size-4 text-primary" />
                  Token mint
                </h2>
                <p className="mt-2 font-mono text-xs text-muted-foreground">
                  Supply {amount(data.mint.supply)} · {data.mint.decimals} decimals
                </p>
                {data.mint.topHolders.length > 0 ? (
                  <ul className="mt-3 flex flex-col gap-px overflow-hidden rounded-sm border border-border bg-border">
                    {data.mint.topHolders.map((holder, index) => (
                      <li key={holder.tokenAccount} className="flex items-center justify-between gap-3 bg-card px-4 py-2.5">
                        <Link
                          to="/explorer"
                          search={{ address: holder.tokenAccount }}
                          className="font-mono text-xs text-primary hover:text-mint"
                        >
                          #{index + 1} {shortAddress(holder.tokenAccount)}
                        </Link>
                        <span className="font-mono text-xs">
                          {amount(holder.amount)}
                          {data.mint && data.mint.supply && holder.amount
                            ? ` · ${((holder.amount / data.mint.supply) * 100).toFixed(2)}%`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}

            <section className="mt-10">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Coins className="size-4 text-primary" />
                Token holdings
              </h2>
              {data.holdings.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No SPL tokens in this wallet.</p>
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
                        <Link
                          to="/explorer"
                          search={{ address: holding.mint }}
                          className="font-mono text-[11px] text-muted-foreground transition-colors hover:text-primary"
                        >
                          {shortAddress(holding.mint)}
                        </Link>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm text-foreground">{amount(holding.amount)}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {holding.valueUsd !== null ? usd(holding.valueUsd) : "no quote"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-10">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Activity className="size-4 text-primary" />
                Recent transactions
              </h2>
              {data.activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No transactions found for this address yet.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-px overflow-hidden rounded-sm border border-border bg-border">
                  {data.activity.map((entry) => (
                    <li
                      key={entry.signature}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-card px-4 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          to="/explorer"
                          search={{ tx: entry.signature }}
                          className="font-mono text-sm text-primary transition-colors hover:text-mint"
                        >
                          {shortAddress(entry.signature)}
                        </Link>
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

            <p className="mt-8 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <Wallet className="size-3.5 text-primary" />
              Also on{" "}
              <a
                href={EXPLORER_HOME}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-mint"
              >
                Solana Explorer
              </a>
            </p>
          </>
        ) : null}
      </div>
    </main>
  );
}

function TransactionView({ signature }: { signature: string }) {
  const fetchTx = useServerFn(lookupTransaction);
  const valid = refKind(signature) === "tx";
  const result = useQuery({
    queryKey: ["explorer-tx", signature],
    queryFn: () => fetchTx({ data: { signature } }),
    enabled: valid,
    retry: false,
  });

  if (!valid) {
    return (
      <p className="mt-10 rounded-sm border border-border bg-card p-5 text-sm text-muted-foreground">
        That doesn't look like a transaction signature. They're 86–88 characters long.
      </p>
    );
  }
  if (result.isLoading) {
    return <p className="mt-10 font-mono text-xs text-muted-foreground">Reading the chain…</p>;
  }
  if (result.isError || !result.data) {
    return (
      <div className="mt-10 rounded-sm border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">Couldn't read that transaction just now.</p>
        <Button variant="outline" size="sm" className="mt-4 gap-2" onClick={() => void result.refetch()}>
          <RefreshCw className="size-3.5" />
          Try again
        </Button>
      </div>
    );
  }
  const tx = result.data;
  if (!tx.found) {
    return (
      <p className="mt-10 rounded-sm border border-border bg-card p-5 text-sm text-muted-foreground">
        No transaction found with that signature. It may still be confirming — try again in a few
        seconds.
      </p>
    );
  }

  return (
    <>
      <section className="mt-8 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-3">
        <div className="bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Status</p>
          <p className={cn("mt-2 font-display text-2xl font-semibold", tx.failed ? "text-destructive" : "text-mint")}>
            {tx.failed ? "Failed" : "Success"}
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{when(tx.time)}</p>
        </div>
        <div className="bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Fee</p>
          <p className="mt-2 font-display text-2xl font-semibold">{amount(tx.feeSol)} SOL</p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            slot {tx.slot?.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Signature</p>
          <ExplorerLink
            value={tx.signature}
            kind="tx"
            className="mt-2 inline-block font-mono text-sm text-primary hover:text-mint"
          >
            {shortAddress(tx.signature)}
          </ExplorerLink>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{tx.accountCount} accounts</p>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Wallet className="size-4 text-primary" />
          SOL balance changes
        </h2>
        {tx.balanceChanges.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No SOL moved besides the fee.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-px overflow-hidden rounded-sm border border-border bg-border">
            {tx.balanceChanges.map((change) => (
              <li key={change.account} className="flex items-center justify-between gap-3 bg-card px-4 py-2.5">
                <Link
                  to="/explorer"
                  search={{ address: change.account }}
                  className="font-mono text-xs text-primary hover:text-mint"
                >
                  {shortAddress(change.account)}
                </Link>
                <span className={cn("font-mono text-xs", change.changeSol < 0 ? "text-destructive" : "text-mint")}>
                  {change.changeSol > 0 ? "+" : ""}
                  {amount(change.changeSol)} SOL
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tx.logs.length > 0 ? (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Activity className="size-4 text-primary" />
            Program logs
          </h2>
          <pre className="mt-3 overflow-x-auto rounded-sm border border-border bg-card p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
            {tx.logs.join("\n")}
          </pre>
        </section>
      ) : null}
    </>
  );
}
