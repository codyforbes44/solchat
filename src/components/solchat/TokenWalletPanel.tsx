import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownUp, Coins, Loader2, Send, Wallet } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildSolchatSwap,
  confirmSignature,
  getMyTokenWallet,
  getTransferContext,
} from "@/lib/tokenpay.functions";
import { SOLCHAT_LINKS, SOLCHAT_TOKEN } from "@/lib/token";
import { shortAddress, type Profile } from "@/lib/solchat";
import { cn } from "@/lib/utils";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function memberName(profile: Profile) {
  return profile.display_name || profile.handle || "anon";
}

export function TokenWalletPanel({
  members,
  defaultRecipientId,
  onSent,
  className,
}: {
  members: Profile[];
  defaultRecipientId?: string | undefined;
  onSent: (body: string) => void;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const loadWallet = useServerFn(getMyTokenWallet);
  const loadTransferContext = useServerFn(getTransferContext);
  const loadSwap = useServerFn(buildSolchatSwap);
  const confirm = useServerFn(confirmSignature);

  const wallet = useQuery({
    queryKey: ["token-wallet"],
    queryFn: () => loadWallet(),
    refetchInterval: 60_000,
  });

  const recipients = useMemo(
    () => members.filter((member) => Boolean(member.wallet_address)),
    [members],
  );

  const [recipientId, setRecipientId] = useState(defaultRecipientId ?? "");
  const [sendAmount, setSendAmount] = useState("");
  const [note, setNote] = useState("");
  const [swapDirection, setSwapDirection] = useState<"buy" | "sell">("buy");
  const [swapAmount, setSwapAmount] = useState("");

  useEffect(() => {
    if (defaultRecipientId) setRecipientId(defaultRecipientId);
  }, [defaultRecipientId]);

  const linked = wallet.data?.linked ? wallet.data : null;

  const tip = useMutation({
    mutationFn: async () => {
      const recipient = recipients.find((member) => member.id === recipientId);
      if (!recipient?.wallet_address) throw new Error("Pick someone with a linked wallet.");
      const amount = Number(sendAmount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount to send.");

      const context = await loadTransferContext({ data: { recipient: recipient.wallet_address } });
      const { sendSolchatTransfer } = await import("@/lib/solanaTx");
      const { signature } = await sendSolchatTransfer({
        recipient: recipient.wallet_address,
        amount,
        decimals: context.decimals,
        blockhash: context.blockhash,
        lastValidBlockHeight: context.lastValidBlockHeight,
      });
      toast.info("Transfer submitted — waiting for confirmation…");
      await confirm({ data: { signature } });
      return { amount, recipient, signature, note: note.trim() };
    },
    onSuccess: (result) => {
      onSent(
        `Sent ${numberFormat.format(result.amount)} ${SOLCHAT_TOKEN.symbol} to @${result.recipient.handle}${
          result.note ? ` — ${result.note}` : ""
        }\n${result.signature}`,
      );
      setSendAmount("");
      setNote("");
      toast.success("Tokens sent and posted to the room.");
      void queryClient.invalidateQueries({ queryKey: ["token-wallet"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const swap = useMutation({
    mutationFn: async () => {
      if (!linked) throw new Error("Link a wallet first.");
      const amount = Number(swapAmount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount to swap.");
      const quote = await loadSwap({
        data: {
          userAddress: linked.address,
          direction: swapDirection,
          amount,
          slippageBps: 150,
        },
      });
      const { submitBase64Transaction } = await import("@/lib/solanaTx");
      const { signature } = await submitBase64Transaction(quote.transaction);
      toast.info("Swap submitted — waiting for confirmation…");
      await confirm({ data: { signature } });
      return { quote, signature };
    },
    onSuccess: ({ quote }) => {
      setSwapAmount("");
      toast.success(
        swapDirection === "buy"
          ? `Swapped ${numberFormat.format(quote.inAmount)} SOL for ~${numberFormat.format(quote.outAmount)} ${SOLCHAT_TOKEN.symbol}.`
          : `Swapped ${numberFormat.format(quote.inAmount)} ${SOLCHAT_TOKEN.symbol} for ~${numberFormat.format(quote.outAmount)} SOL.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["token-wallet"] });
      void queryClient.invalidateQueries({ queryKey: ["wallet-snapshot"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="rounded-sm border border-border bg-card p-3">
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <Wallet className="size-3.5 text-primary" />
          your balances
        </p>

        {wallet.isLoading ? (
          <p className="mt-3 font-mono text-xs text-muted-foreground">Reading the chain…</p>
        ) : !linked ? (
          <div className="mt-3">
            <p className="text-sm text-muted-foreground">
              Link a Solana wallet to hold, send and swap {SOLCHAT_TOKEN.symbol} from the room.
            </p>
            <Button asChild size="sm" className="mt-3 bg-sol-gradient text-primary-foreground">
              <Link to="/wallet">Link a wallet</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-sm border border-border bg-surface/60 px-2.5 py-2">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">SOL</p>
              <p className="font-display text-base font-semibold text-foreground">
                {numberFormat.format(linked.solBalance)}
              </p>
              {linked.solPriceUsd ? (
                <p className="font-mono text-[10px] text-muted-foreground">
                  {usdFormat.format(linked.solBalance * linked.solPriceUsd)}
                </p>
              ) : null}
            </div>
            <div className="rounded-sm border border-border bg-surface/60 px-2.5 py-2">
              <p className="font-mono text-[10px] uppercase tracking-widest text-mint">
                {SOLCHAT_TOKEN.symbol}
              </p>
              <p className="font-display text-base font-semibold text-foreground">
                {numberFormat.format(linked.tokenBalance)}
              </p>
              {linked.tokenPriceUsd ? (
                <p className="font-mono text-[10px] text-muted-foreground">
                  {usdFormat.format(linked.tokenBalance * linked.tokenPriceUsd)}
                </p>
              ) : null}
            </div>
            <p className="col-span-2 truncate font-mono text-[10px] text-muted-foreground">
              {shortAddress(linked.address)} · live from the chain
            </p>
          </div>
        )}
      </div>

      {linked ? (
        <>
          <div className="rounded-sm border border-border bg-card p-3">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              <ArrowDownUp className="size-3.5 text-primary" />
              swap
            </p>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-sm border border-border p-1">
              {(["buy", "sell"] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  onClick={() => setSwapDirection(direction)}
                  className={cn(
                    "rounded-sm px-2 py-1.5 font-mono text-[11px] uppercase tracking-widest transition-colors",
                    swapDirection === direction
                      ? "bg-sol-gradient text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {direction === "buy" ? "SOL → SOLCHAT" : "SOLCHAT → SOL"}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Input
                value={swapAmount}
                onChange={(event) => setSwapAmount(event.target.value)}
                inputMode="decimal"
                placeholder={swapDirection === "buy" ? "0.1 SOL" : `1000 ${SOLCHAT_TOKEN.symbol}`}
                className="h-9 font-mono text-sm"
              />
              <Button
                type="button"
                size="sm"
                disabled={swap.isPending || !swapAmount.trim()}
                onClick={() => swap.mutate()}
                className="h-9 shrink-0 bg-sol-gradient text-primary-foreground"
              >
                {swap.isPending ? <Loader2 className="size-4 animate-spin" /> : "Swap"}
              </Button>
            </div>
            <p className="mt-2 font-mono text-[10px] text-muted-foreground">
              Routed through Jupiter · 1.5% max slippage · you approve in your wallet.{" "}
              <a
                href={SOLCHAT_LINKS.dexscreener}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                Chart
              </a>
            </p>
          </div>

          <div className="rounded-sm border border-border bg-card p-3">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              <Coins className="size-3.5 text-mint" />
              send in chat
            </p>
            <select
              value={recipientId}
              onChange={(event) => setRecipientId(event.target.value)}
              className="mt-3 h-9 w-full rounded-sm border border-border bg-surface/60 px-2 text-sm text-foreground"
            >
              <option value="">Choose a member…</option>
              {recipients.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberName(member)} · @{member.handle}
                </option>
              ))}
            </select>
            <div className="mt-2 flex items-center gap-2">
              <Input
                value={sendAmount}
                onChange={(event) => setSendAmount(event.target.value)}
                inputMode="decimal"
                placeholder={`Amount of ${SOLCHAT_TOKEN.symbol}`}
                className="h-9 font-mono text-sm"
              />
              <Button
                type="button"
                size="sm"
                disabled={tip.isPending || !recipientId || !sendAmount.trim()}
                onClick={() => tip.mutate()}
                className="h-9 shrink-0 bg-sol-gradient text-primary-foreground"
              >
                {tip.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </Button>
            </div>
            <Input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add a note (optional)"
              maxLength={120}
              className="mt-2 h-9 text-sm"
            />
            <p className="mt-2 font-mono text-[10px] text-muted-foreground">
              {recipients.length === 0
                ? "Nobody here has linked a wallet yet."
                : "Confirmed transfers post to the room with their transaction link."}
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
