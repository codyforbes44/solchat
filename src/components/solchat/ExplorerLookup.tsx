import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ExternalLink, Search } from "lucide-react";

import { EXPLORER_HOME, explorerUrl, refKind } from "@/lib/explorer";
import { cn } from "@/lib/utils";

/**
 * Paste-anything lookup: works out whether the value is a wallet/token address
 * or a transaction signature and opens it on Solana Explorer.
 */
export function ExplorerLookup({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const trimmed = value.trim();
  const kind = trimmed ? refKind(trimmed) : null;

  function open() {
    if (!kind) return;
    if (kind === "address") {
      void navigate({ to: "/explorer", search: { address: trimmed } });
      return;
    }
    window.open(explorerUrl(kind, trimmed), "_blank", "noopener,noreferrer");
  }

  return (
    <div className={cn("rounded-sm border border-border bg-card p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold sm:text-lg">Look it up yourself</h2>
        <a
          href={EXPLORER_HOME}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
        >
          Solana Explorer
          <ExternalLink className="size-3" />
        </a>
      </div>
      <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
        Paste a wallet address to open the wallet explorer, or a transaction signature to view it
        on Solana Explorer.
      </p>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          open();
        }}
      >
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Address or signature…"
          aria-label="Solana address or transaction signature"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-sm border border-border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary sm:text-sm"
        />
        <button
          type="submit"
          disabled={!kind}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm bg-sol-gradient px-4 py-2 font-mono text-[11px] uppercase tracking-widest text-primary-foreground transition-opacity disabled:opacity-40"
        >
          <Search className="size-3.5" />
          Look up
        </button>
      </form>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {!trimmed
          ? "waiting for input"
          : kind === "address"
            ? "looks like an address — opens the wallet explorer"
            : kind === "tx"
              ? "looks like a transaction"
              : "that doesn't look like a Solana address or signature"}
      </p>
    </div>
  );
}
