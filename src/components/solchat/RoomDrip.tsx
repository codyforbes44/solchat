import { useMutation, useQuery } from "@tanstack/react-query";
import { Coins, ExternalLink, Loader2 } from "lucide-react";

import {
  claimSolchat,
  getTokenFaucetStatus,
  type TokenFaucetResult,
} from "@/lib/faucet.functions";
import { explorerUrl } from "@/lib/explorer";
import { SOLCHAT_TOKEN } from "@/lib/token";

const tokenFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * The $SOLCHAT drip inside a chat room: members claim to their linked wallet and
 * the claim is recorded against this room, so we can see where the drip is busiest.
 */
export function RoomDrip({
  roomId,
  roomName,
  walletAddress,
}: {
  roomId: string;
  roomName: string;
  walletAddress: string | null;
}) {
  const status = useQuery({
    queryKey: ["token-faucet-status"],
    queryFn: () => getTokenFaucetStatus(),
    refetchInterval: 60_000,
  });

  const claim = useMutation<TokenFaucetResult, Error, void>({
    mutationFn: () => claimSolchat({ data: { address: walletAddress!, roomId } }),
    onSuccess: () => status.refetch(),
  });

  const amount = status.data?.amountTokens ?? 1000;
  const closed = status.data ? !status.data.open : false;

  return (
    <section className="rounded-sm border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <Coins className="size-3.5 text-mint" aria-hidden />
        <h3 className="font-display text-xs font-semibold tracking-wide">
          {SOLCHAT_TOKEN.symbol} drip
        </h3>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
        Claim {tokenFormat.format(amount)} {SOLCHAT_TOKEN.symbol} to your linked wallet. Claims made
        here are counted for #{roomName}.
      </p>

      {!walletAddress ? (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">
          Link a wallet in Settings to claim.
        </p>
      ) : (
        <button
          type="button"
          onClick={() => claim.mutate()}
          disabled={claim.isPending || closed || claim.isSuccess}
          className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded border border-mint/60 px-3 py-2 text-xs font-medium text-mint transition-colors hover:bg-mint/10 disabled:opacity-40"
        >
          {claim.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
          {claim.isPending
            ? "Sending…"
            : closed
              ? "Tap is empty"
              : `Claim ${tokenFormat.format(amount)}`}
        </button>
      )}

      <div className="mt-2 min-h-4 text-[11px]">
        {claim.isError ? (
          <p className="text-destructive">{claim.error.message}</p>
        ) : claim.isSuccess ? (
          <a
            href={explorerUrl("tx", claim.data.signature)}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-mint underline decoration-dotted"
          >
            Claimed — view transaction
            <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </section>
  );
}
