import { useMutation } from "@tanstack/react-query";
import { Droplets, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";
import { claimDevnetSol, type FaucetResult } from "@/lib/faucet.functions";
import { explorerUrl, refKind } from "@/lib/explorer";
import { cn } from "@/lib/utils";

/**
 * Test-SOL tap for visitors who aren't signed in: paste any Solana address and
 * receive a small amount of devnet SOL, then watch it land on the explorer.
 */
export function DevnetFaucet({ className }: { className?: string }) {
  const [address, setAddress] = useState("");
  const trimmed = address.trim();
  const looksLikeAddress = refKind(trimmed) === "address";

  const claim = useMutation<FaucetResult, Error, string>({
    mutationFn: (value) => claimDevnetSol({ data: { address: value } }),
  });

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
          Test SOL faucet
        </h2>
        <span className="rounded-full border border-border/70 px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
          devnet
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Grab 0.1 free test SOL for any address to try balances and transactions. This is play money
        on Solana's test network — it has no value and never touches your real funds.
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        The shared test tap runs dry sometimes — if it does, try{" "}
        <a
          href="https://faucet.solana.com"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-dotted hover:text-foreground"
        >
          faucet.solana.com
        </a>
        .
      </p>

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          if (looksLikeAddress) claim.mutate(trimmed);
        }}
      >
        <label className="sr-only" htmlFor="faucet-address">
          Solana address
        </label>
        <input
          id="faucet-address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="Paste a Solana address"
          className="min-w-0 flex-1 rounded border border-border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
        />
        <button
          type="submit"
          disabled={!looksLikeAddress || claim.isPending}
          className="inline-flex items-center justify-center gap-2 rounded bg-sol-gradient px-4 py-2 text-sm font-medium text-background transition-opacity disabled:opacity-40"
        >
          {claim.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Send 0.1 test SOL
        </button>
      </form>

      <div aria-live="polite" className="mt-3 min-h-5 text-xs">
        {!trimmed ? (
          <span className="text-muted-foreground">
            No wallet yet? Any Solana wallet address works.
          </span>
        ) : !looksLikeAddress ? (
          <span className="text-muted-foreground">
            That doesn't look like a Solana address yet.
          </span>
        ) : claim.isError ? (
          <span className="text-destructive">{claim.error.message}</span>
        ) : claim.isSuccess ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="text-primary">
              Sent {claim.data.amountSol} test SOL
              {claim.data.balanceSol != null
                ? ` — devnet balance now ${claim.data.balanceSol.toFixed(3)} SOL`
                : ""}
            </span>
            <a
              href={explorerUrl("tx", claim.data.signature, "devnet")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline decoration-dotted hover:text-foreground"
            >
              View transaction <ExternalLink className="size-3" aria-hidden />
            </a>
            <a
              href={explorerUrl("address", trimmed, "devnet")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline decoration-dotted hover:text-foreground"
            >
              View address <ExternalLink className="size-3" aria-hidden />
            </a>
          </div>
        ) : (
          <span className="text-muted-foreground">Ready when you are.</span>
        )}
      </div>
    </section>
  );
}
