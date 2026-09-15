import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Droplets } from "lucide-react";

import { ChatShell } from "@/components/solchat/ChatShell";
import { ExplorerLink } from "@/components/solchat/ChainText";
import { getFaucetLedger } from "@/lib/faucet.functions";
import { shortAddress } from "@/lib/solchat";

export const Route = createFileRoute("/_authenticated/faucet-log")({
  head: () => ({
    meta: [
      { title: "Faucet activity — SolChat" },
      {
        name: "description",
        content: "Track how much SOL the SolChat faucet has given out and who claimed it.",
      },
      { property: "og:title", content: "Faucet activity — SolChat" },
      {
        property: "og:description",
        content: "Track how much SOL the SolChat faucet has given out and who claimed it.",
      },
    ],
  }),
  component: FaucetLogPage,
});

function sol(value: number) {
  return `${value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")} SOL`;
}

const tokenFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function tokens(value: number) {
  return `${tokenFormat.format(value)} $SOLCHAT`;
}

function when(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 font-display text-xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function FaucetLogPage() {
  const fetchLedger = useServerFn(getFaucetLedger);
  const ledger = useQuery({
    queryKey: ["faucet-ledger"],
    queryFn: () => fetchLedger(),
    refetchInterval: 30_000,
  });

  const data = ledger.data;

  return (
    <ChatShell>
      <section className="sol-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-sol-gradient">
              <Droplets className="size-4 text-primary-foreground" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                Faucet activity
              </h1>
              <p className="text-xs text-muted-foreground">
                Every payout from the homepage faucet, newest first.
              </p>
            </div>
          </div>

          {ledger.isLoading ? (
            <p className="mt-8 font-mono text-xs text-muted-foreground">Counting payouts…</p>
          ) : ledger.isError ? (
            <p className="mt-8 text-sm text-muted-foreground">
              Couldn't load faucet activity just now. It'll retry shortly.
            </p>
          ) : data ? (
            <>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Sent all time" value={sol(data.totalSol)} hint={`${data.totalClaims} claims`} />
                <Stat label="Last 24 hours" value={sol(data.sol24h)} hint={`${data.claims24h} claims`} />
                <Stat
                  label="Left today"
                  value={sol(data.remainingTodaySol)}
                  hint={`cap ${sol(data.dailyCapSol)}`}
                />
                <Stat
                  label="Faucet wallet"
                  value={data.configured && data.poolSol !== null ? sol(data.poolSol) : "not funded"}
                  hint={`${sol(data.amountSol)} per claim`}
                />
              </div>

              <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {data.uniqueVisitors} distinct visitor{data.uniqueVisitors === 1 ? "" : "s"} · updated{" "}
                {when(data.fetchedAt)}
              </p>

              <h2 className="mt-8 font-display text-sm font-semibold text-foreground">
                $SOLCHAT drip
              </h2>
              {data.tokenWalletAddress ? (
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  Top this wallet up with $SOLCHAT to keep the drip open:{" "}
                  <ExplorerLink
                    value={data.tokenWalletAddress}
                    className="text-primary transition-colors hover:text-mint"
                  >
                    {data.tokenWalletAddress}
                  </ExplorerLink>
                </p>
              ) : null}
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                  label="Sent all time"
                  value={tokens(data.tokenTotal)}
                  hint={`${data.tokenTotalClaims} claims`}
                />
                <Stat label="Last 24 hours" value={tokens(data.token24h)} />
                <Stat
                  label="Left today"
                  value={tokens(data.tokenRemainingToday)}
                  hint={`cap ${tokens(data.tokenDailyCap)}`}
                />
                <Stat
                  label="Faucet holds"
                  value={data.tokenPool !== null ? tokens(data.tokenPool) : "not funded"}
                  hint={`${tokens(data.tokenAmount)} per claim`}
                />
              </div>
              {data.tokenBySource.length > 0 ? (
                <div className="mt-4">
                  <h3 className="font-display text-xs font-semibold text-foreground">
                    Where claims came from
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {data.tokenBySource.map((entry) => (
                      <li
                        key={entry.source}
                        className="flex items-center justify-between gap-3 rounded-sm border border-border bg-card px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-xs text-foreground">
                          {entry.source}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {entry.claims} claim{entry.claims === 1 ? "" : "s"} ·{" "}
                          {tokens(entry.tokens)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {data.tokenRecent.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-1.5">
                  {data.tokenRecent.slice(0, 20).map((claim) => (
                    <li
                      key={claim.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-sm border border-border bg-card px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <ExplorerLink
                          value={claim.address}
                          className="font-mono text-xs text-primary transition-colors hover:text-mint"
                        >
                          {shortAddress(claim.address, 6)}
                        </ExplorerLink>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {claim.source}
                          {" · "}
                          {when(claim.createdAt)}
                          {claim.signature && claim.signature !== "pending" ? (
                            <>
                              {" · "}
                              <ExplorerLink
                                value={claim.signature}
                                kind="tx"
                                className="text-primary transition-colors hover:text-mint"
                              >
                                transaction
                              </ExplorerLink>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-mint">
                        {tokens(claim.amountTokens)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  No $SOLCHAT claims yet.
                  {data.tokenWalletAddress
                    ? " Fund the faucet wallet with $SOLCHAT to open the drip."
                    : ""}
                </p>
              )}

              <h2 className="mt-8 font-display text-sm font-semibold text-foreground">
                Recent SOL claims
              </h2>
              {data.recent.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Nobody has claimed from the faucet yet.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-1.5">
                  {data.recent.map((claim) => (
                    <li
                      key={claim.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-sm border border-border bg-card px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <ExplorerLink
                          value={claim.address}
                          className="font-mono text-xs text-primary transition-colors hover:text-mint"
                        >
                          {shortAddress(claim.address, 6)}
                        </ExplorerLink>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {when(claim.createdAt)}
                          {claim.signature && claim.signature !== "pending" ? (
                            <>
                              {" · "}
                              <ExplorerLink
                                value={claim.signature}
                                kind="tx"
                                className="text-primary transition-colors hover:text-mint"
                              >
                                transaction
                              </ExplorerLink>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-mint">
                        {sol(claim.amountSol)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>
      </section>
    </ChatShell>
  );
}
