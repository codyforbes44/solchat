import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Lock, LockOpen, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STAKE_TIERS } from "@/lib/staking";
import { getStakingOverview, stakeTokens, unstakeTokens } from "@/lib/staking.functions";
import { SOLCHAT_TOKEN } from "@/lib/token";
import { cn } from "@/lib/utils";

const amountFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function whenUnlocks(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "unlocked";
  const days = Math.ceil(ms / 86_400_000);
  return `unlocks in ${days} day${days === 1 ? "" : "s"}`;
}

/**
 * Staking: members commit $SOLCHAT for a lock period to earn more voting weight.
 * The tokens never leave their wallet — the commitment only counts while the wallet
 * still holds them, which is checked against Solana.
 */
export function StakingPanel() {
  const queryClient = useQueryClient();
  const fetchOverview = useServerFn(getStakingOverview);
  const stake = useServerFn(stakeTokens);
  const release = useServerFn(unstakeTokens);

  const [amount, setAmount] = useState("");
  const [lockDays, setLockDays] = useState<number>(STAKE_TIERS[0].days);

  const overview = useQuery({
    queryKey: ["staking-overview"],
    queryFn: () => fetchOverview(),
    refetchInterval: 60_000,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["staking-overview"] });
    void queryClient.invalidateQueries({ queryKey: ["governance-proposals"] });
  };

  const commit = useMutation({
    mutationFn: () => stake({ data: { amount: Number(amount), lockDays } }),
    onSuccess: (result) => {
      setAmount("");
      toast.success(`Staked — your voting weight on those tokens is now ${result.multiplier}×.`);
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const unstake = useMutation({
    mutationFn: (id: string) => release({ data: { id } }),
    onSuccess: () => {
      toast.success("Stake released.");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const data = overview.data;
  const parsed = Number(amount);
  const canStake =
    Boolean(data?.walletLinked) &&
    Number.isFinite(parsed) &&
    parsed > 0 &&
    parsed <= (data?.available ?? 0);

  return (
    <section className="mt-6 rounded-sm border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-mint" aria-hidden />
        <h2 className="font-display text-sm font-semibold">Stake for voting power</h2>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        Commit {SOLCHAT_TOKEN.symbol} for a set period and each committed token counts for more when
        you vote. The tokens stay in your own wallet — we only check the wallet still holds them.
        Reward points build up while a stake is locked; payouts start once a reward pool is funded.
      </p>

      {overview.isLoading ? (
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">Reading your wallet…</p>
      ) : !data?.walletLinked ? (
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">
          Link a Solana wallet in Settings to stake.
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Figure label="Balance" value={amountFormat.format(data.balance)} />
            <Figure label="Staked" value={amountFormat.format(data.stakedTotal)} />
            <Figure
              label="Voting power"
              value={amountFormat.format(data.votingPower)}
              hint={`+${amountFormat.format(data.bonusWeight)} from staking`}
            />
            <Figure label="Reward points" value={amountFormat.format(data.totalPoints)} />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {STAKE_TIERS.map((tier) => (
              <button
                key={tier.days}
                type="button"
                onClick={() => setLockDays(tier.days)}
                className={cn(
                  "rounded-sm border px-3 py-1.5 font-mono text-[11px] transition-colors",
                  lockDays === tier.days
                    ? "border-mint bg-mint/10 text-mint"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {tier.days} days · {tier.multiplier}×
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Input
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              placeholder={`Amount (up to ${amountFormat.format(data.available)})`}
              className="h-9 font-mono text-sm"
              aria-label={`Amount of ${SOLCHAT_TOKEN.symbol} to stake`}
            />
            <Button
              type="button"
              size="sm"
              className="h-9 shrink-0 bg-sol-gradient text-primary-foreground"
              disabled={!canStake || commit.isPending}
              onClick={() => commit.mutate()}
            >
              {commit.isPending ? <Loader2 className="size-4 animate-spin" /> : "Stake"}
            </Button>
          </div>

          {data.stakes.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-1.5">
              {data.stakes.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 rounded-sm border border-border bg-surface/40 px-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {row.unlocked ? (
                      <LockOpen className="size-3.5 shrink-0 text-mint" aria-hidden />
                    ) : (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                    <span className="truncate font-mono text-[11px] text-foreground">
                      {amountFormat.format(row.amount)} · {row.multiplier}× ·{" "}
                      {whenUnlocks(row.unlocksAt)} · {amountFormat.format(row.points)} pts
                    </span>
                  </span>
                  {row.unlocked ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 shrink-0 text-[11px]"
                      disabled={unstake.isPending}
                      onClick={() => unstake.mutate(row.id)}
                    >
                      Release
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            community · {amountFormat.format(data.communityStaked)} {SOLCHAT_TOKEN.symbol} staked by{" "}
            {data.communityStakers} member{data.communityStakers === 1 ? "" : "s"}
          </p>
        </>
      )}
    </section>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-sm border border-border bg-surface/40 p-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-display text-base font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-0.5 font-mono text-[10px] text-mint">{hint}</p> : null}
    </div>
  );
}
