import { useMutation, useQuery } from "@tanstack/react-query";
import { Droplets, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";

import { claimSol, getFaucetStatus, type FaucetResult } from "@/lib/faucet.functions";
import { explorerUrl, refKind } from "@/lib/explorer";
import { cn } from "@/lib/utils";

/**
 * Real-SOL faucet for visitors who aren't signed in: paste any Solana address
 * and receive a small amount of spendable SOL from the project's faucet wallet.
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

  const claim = useMutation<FaucetResult, Error, string>({
    mutationFn: (value) => claimSol({ data: { address: value } }),
    onSuccess: () => status.refetch(),
  });

  const amount = status.data?.amountSol ?? 0.01;
  const closed = status.data ? !status.data.open : false;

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
          SOL faucet
        </h2>
        <span className="rounded-full border border-border/70 px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
          mainnet
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Claim {amount} real SOL for any Solana address — spendable, not test money. One claim per
        address, one per visitor a day, while the faucet lasts.
      </p>
      {status.data?.poolSol !== null && status.data?.poolSol !== undefined ? (
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
          faucet pool · {status.data.poolSol.toFixed(4)} SOL
          {status.data.remainingTodaySol !== null
            ? ` · ${status.data.remainingTodaySol.toFixed(3)} SOL left today`
            : ""}
        </p>
      ) : null}
      {closed ? (
        <p className="mt-2 text-xs text-mint">
          The faucet is empty right now — it refills when the wallet is topped up.
        </p>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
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
        <button
          type="submit"
          disabled={!looksLikeAddress || claim.isPending || closed}
          className="inline-flex items-center justify-center gap-2 rounded bg-sol-gradient px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {claim.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {claim.isPending ? "Sending…" : `Send ${amount} SOL`}
        </button>
      </form>

      <div className="mt-3 min-h-5 text-xs">
        {claim.isError ? (
          <p className="text-destructive">{claim.error.message}</p>
        ) : claim.isSuccess ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="text-mint">Sent {claim.data.amountSol} SOL.</span>
            <a
              href={explorerUrl("tx", claim.data.signature)}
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
