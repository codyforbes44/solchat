import { ExternalLink } from "lucide-react";

import { explorerUrl, tokenizeChainRefs } from "@/lib/explorer";
import { shortAddress } from "@/lib/solchat";
import { cn } from "@/lib/utils";

/**
 * Renders message text, turning any Solana address or transaction signature
 * into a link out to Solana Explorer.
 */
export function ChainText({ text, className }: { text: string; className?: string }) {
  const segments = tokenizeChainRefs(text);

  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>
      {segments.map((segment, index) =>
        segment.type === "text" ? (
          <span key={index}>{segment.value}</span>
        ) : (
          <a
            key={index}
            href={explorerUrl(segment.kind, segment.value)}
            target="_blank"
            rel="noreferrer noopener"
            title={`${segment.kind === "tx" ? "Transaction" : "Address"} ${segment.value} on Solana Explorer`}
            className="inline-flex max-w-full items-center gap-1 break-all rounded-sm border border-border bg-accent/50 px-1 py-px align-baseline font-mono text-[0.8em] text-primary transition-colors hover:border-primary hover:text-mint"
          >
            {segment.kind === "tx" ? shortAddress(segment.value) : shortAddress(segment.value)}
            <ExternalLink className="size-3 shrink-0 opacity-70" />
          </a>
        ),
      )}
    </p>
  );
}

/** Small standalone explorer link, e.g. for a wallet badge. */
export function ExplorerLink({
  value,
  kind = "address",
  children,
  className,
}: {
  value: string;
  kind?: "address" | "tx";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={explorerUrl(kind, value)}
      target="_blank"
      rel="noreferrer noopener"
      title={`View ${value} on Solana Explorer`}
      className={className}
    >
      {children}
    </a>
  );
}
