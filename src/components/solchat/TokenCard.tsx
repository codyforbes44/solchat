import { useState } from "react";
import { BarChart3, Check, Copy, ExternalLink, Rocket } from "lucide-react";

import { SOLCHAT_LINKS, SOLCHAT_TOKEN } from "@/lib/token";
import { cn } from "@/lib/utils";

/** Shows the live $SOLCHAT mint address with copy and market links. */
export function TokenCard({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SOLCHAT_TOKEN.mint);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className={cn("rounded-sm border border-border bg-card p-5", className)}>
      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
        <span className="inline-block size-1.5 animate-pulse rounded-full bg-mint" />
        token live on solana
      </p>
      <h2 className="mt-3 font-display text-xl font-semibold tracking-tight sm:text-2xl">
        <span className="text-sol-gradient">{SOLCHAT_TOKEN.symbol}</span> is live
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        This is the only official contract address. Always check it before you buy.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-sm border border-border bg-surface/60 p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground sm:text-sm">
          {SOLCHAT_TOKEN.mint}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label="Copy the $SOLCHAT token address"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5" />}
          {copied ? "copied" : "copy"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          { href: SOLCHAT_LINKS.pumpfun, label: "Buy on pump.fun", icon: Rocket },
          { href: SOLCHAT_LINKS.dexscreener, label: "Chart", icon: BarChart3 },
          { href: SOLCHAT_LINKS.jupiter, label: "Swap on Jupiter", icon: ExternalLink },
          { href: SOLCHAT_LINKS.explorer, label: "Explorer", icon: ExternalLink },
        ].map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            <link.icon className="size-4 text-primary" />
            {link.label}
          </a>
        ))}
      </div>
    </section>
  );
}
