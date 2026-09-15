import { useMutation, useQuery } from "@tanstack/react-query";
import { Coins, Droplets, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";

import {
  claimSol,
  claimSolchat,
  getFaucetStatus,
  getTokenFaucetStatus,
  type FaucetResult,
  type TokenFaucetResult,
} from "@/lib/faucet.functions";
import { explorerUrl, refKind } from "@/lib/explorer";
import { SOLCHAT_TOKEN } from "@/lib/token";
import { cn } from "@/lib/utils";

const tokenFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * Real faucet for visitors who aren't signed in: paste any Solana address and
 * receive spendable SOL, or a starter amount of $SOLCHAT, from the project wallet.
 */
export function SolFaucet({ className }: { className?: string }) {
  const [address, setAddress] = useState("");
  const trimmed = address.trim();
  const looksLikeAddress = refKind(trimmed) === "address";

  const status = useQuery({
    queryKey: ["faucet-status"],
    queryFn: () => getFaucetStatus(),
    refetchInterval: 60_000,
  });

  const tokenStatus = useQuery({
    queryKey: ["token-faucet-status"],
    queryFn: () => getTokenFaucetStatus(),
    refetchInterval: 60_000,
  });

  const claim = useMutation<FaucetResult, Error, string>({
    mutationFn: (value) => claimSol({ data: { address: value } }),
    onSuccess: () => status.refetch(),
  });

  const tokenClaim = useMutation<TokenFaucetResult, Error, string>({
    mutationFn: (value) => claimSolchat({ data: { address: value } }),
    onSuccess: () => tokenStatus.refetch(),
  });

  const amount = status.data?.amountSol ?? 0.01;
  const tokenAmount = tokenStatus.data?.amountTokens ?? 1000;
  const closed = status.data ? !status.data.open : false;
  const tokenClosed = tokenStatus.data ? !tokenStatus.data.open : false;
  const busy = claim.isPending || tokenClaim.isPending;

  return (
    <section
      className={cn(
        "rounded border border-border/70 bg-card/60 p-5 backdrop-blur sm:p-6",
        className,
      )}
      aria-labelledby="faucet-heading"
    >
      <div className="flex items-center gap-2">
        <Droplets className="size-4 text-primary" aria-hidden />
        <h2 id="faucet-heading" className="font-display text-sm font-semibold tracking-wide">
          SOL &amp; {SOLCHAT_TOKEN.symbol} faucet
        </h2>
        <span className="rounded-full border border-border/70 px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
          mainnet
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Paste any Solana address to claim {amount} real SOL, or{" "}
        {tokenFormat.format(tokenAmount)} {SOLCHAT_TOKEN.symbol} to spend in chat. One claim per
        address, one per visitor a day, while the faucet lasts.
      </p>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
        {status.data?.poolSol !== null && status.data?.poolSol !== undefined
          ? `pool · ${status.data.poolSol.toFixed(4)} SOL`
          : "pool · SOL unknown"}
        {tokenStatus.data?.poolTokens !== null && tokenStatus.data?.poolTokens !== undefined
          ? ` · ${tokenFormat.format(tokenStatus.data.poolTokens)} ${SOLCHAT_TOKEN.symbol}`
          : ""}
        {status.data?.remainingTodaySol !== null && status.data?.remainingTodaySol !== undefined
          ? ` · ${status.data.remainingTodaySol.toFixed(3)} SOL left today`
          : ""}
      </p>
      {closed || tokenClosed ? (
        <p className="mt-2 text-xs text-mint">
          {closed && tokenClosed
            ? "Both taps are empty right now — they refill when the wallet is topped up."
            : closed
              ? "The SOL tap is empty right now — it refills when the wallet is topped up."
              : `The ${SOLCHAT_TOKEN.symbol} tap is empty right now — it refills when the wallet is topped up.`}
        </p>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (looksLikeAddress) claim.mutate(trimmed);
        }}
      >
        <label className="sr-only" htmlFor="sol-faucet-address">
          Solana address
        </label>
        <input
          id="sol-faucet-address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="Paste a Solana address"
          className="min-w-0 flex-1 rounded border border-border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={!looksLikeAddress || busy || closed}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded bg-sol-gradient px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {claim.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {claim.isPending ? "Sending…" : `Send ${amount} SOL`}
          </button>
          <button
            type="button"
            onClick={() => {
              if (looksLikeAddress) tokenClaim.mutate(trimmed);
            }}
            disabled={!looksLikeAddress || busy || tokenClosed}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded border border-mint/60 px-4 py-2 text-sm font-medium text-mint transition-colors hover:bg-mint/10 disabled:opacity-40"
          >
            {tokenClaim.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Coins className="size-4" aria-hidden />
            )}
            {tokenClaim.isPending
              ? "Sending…"
              : `Send ${tokenFormat.format(tokenAmount)} ${SOLCHAT_TOKEN.symbol}`}
          </button>
        </div>
      </form>

      <div className="mt-3 min-h-5 text-xs">
        {claim.isError || tokenClaim.isError ? (
          <p className="text-destructive">
            {(claim.error ?? tokenClaim.error)?.message ?? "Something went wrong."}
          </p>
        ) : claim.isSuccess || tokenClaim.isSuccess ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="text-mint">
              {tokenClaim.isSuccess
                ? `Sent ${tokenFormat.format(tokenClaim.data.amountTokens)} ${SOLCHAT_TOKEN.symbol}.`
                : `Sent ${claim.data?.amountSol} SOL.`}
            </span>
            <a
              href={explorerUrl(
                "tx",
                tokenClaim.isSuccess ? tokenClaim.data.signature : (claim.data?.signature ?? ""),
              )}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 underline decoration-dotted hover:text-foreground"
            >
              View transaction
              <ExternalLink className="size-3" aria-hidden />
            </a>
            <a
              href={explorerUrl("address", trimmed)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 underline decoration-dotted hover:text-foreground"
            >
              View address
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </p>
        ) : (
          <p className="text-muted-foreground">
            {trimmed && !looksLikeAddress
              ? "That doesn't look like a Solana address."
              : "Ready when you are."}
          </p>
        )}
      </div>
    </section>
  );
}
