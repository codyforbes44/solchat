import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { STAKE_TIERS, multiplierForDays, rewardPoints } from "@/lib/staking";
import { SOLCHAT_TOKEN } from "@/lib/token";

export type StakeRow = {
  id: string;
  amount: number;
  lockDays: number;
  multiplier: number;
  createdAt: string;
  unlocksAt: string;
  unlocked: boolean;
  points: number;
};

export type StakingOverview = {
  walletLinked: boolean;
  balance: number;
  stakedTotal: number;
  available: number;
  bonusWeight: number;
  votingPower: number;
  totalPoints: number;
  communityStaked: number;
  communityStakers: number;
  stakes: StakeRow[];
};

/** Everything the governance page needs to show staking and voting power. */
export const getStakingOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StakingOverview> => {
    const { activeStakes, stakeBonus, walletTokenBalance } = await import("@/lib/staking.server");

    const { data: profile } = await context.supabase
      .from("profiles")
      .select("wallet_address")
      .eq("id", context.userId)
      .maybeSingle();
    const wallet = profile?.wallet_address ?? null;

    const [balance, stakes, community] = await Promise.all([
      wallet ? walletTokenBalance(wallet) : Promise.resolve(0),
      activeStakes(context.supabase, context.userId),
      context.supabase.from("token_stakes").select("user_id, amount").is("released_at", null),
    ]);

    const stakedTotal = stakes.reduce((total, stake) => total + stake.amount, 0);
    const bonusWeight = stakeBonus(stakes, balance);
    const rows: StakeRow[] = stakes.map((stake) => ({
      id: stake.id,
      amount: stake.amount,
      lockDays: stake.lockDays,
      multiplier: multiplierForDays(stake.lockDays),
      createdAt: stake.createdAt,
      unlocksAt: stake.unlocksAt,
      unlocked: new Date(stake.unlocksAt).getTime() <= Date.now(),
      points: rewardPoints(stake.amount, stake.lockDays, stake.createdAt),
    }));

    const communityRows = community.data ?? [];

    return {
      walletLinked: Boolean(wallet),
      balance,
      stakedTotal,
      available: Math.max(0, balance - stakedTotal),
      bonusWeight,
      votingPower: balance + bonusWeight,
      totalPoints: Math.round(rows.reduce((sum, row) => sum + row.points, 0) * 100) / 100,
      communityStaked: communityRows.reduce((sum, row) => sum + Number(row.amount), 0),
      communityStakers: new Set(communityRows.map((row) => row.user_id)).size,
      stakes: rows,
    };
  });

/** Commits an amount of $SOLCHAT for a lock period, verified against the wallet. */
export const stakeTokens = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        amount: z.number().positive(),
        lockDays: z.number().int().refine((days) => STAKE_TIERS.some((tier) => tier.days === days), {
          message: "Choose one of the offered lock periods.",
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { activeStakes, walletTokenBalance } = await import("@/lib/staking.server");

    const { data: profile } = await context.supabase
      .from("profiles")
      .select("wallet_address")
      .eq("id", context.userId)
      .maybeSingle();
    const wallet = profile?.wallet_address;
    if (!wallet) {
      throw new Error(`Link a Solana wallet holding ${SOLCHAT_TOKEN.symbol} before staking.`);
    }

    const [balance, stakes] = await Promise.all([
      walletTokenBalance(wallet),
      activeStakes(context.supabase, context.userId),
    ]);
    const staked = stakes.reduce((total, stake) => total + stake.amount, 0);
    if (staked + data.amount > balance + 1e-9) {
      throw new Error(
        `Your wallet holds ${balance.toLocaleString("en-US")} ${SOLCHAT_TOKEN.symbol} and ${staked.toLocaleString("en-US")} is already staked.`,
      );
    }

    const { error } = await context.supabase.from("token_stakes").insert({
      user_id: context.userId,
      amount: data.amount,
      lock_days: data.lockDays,
      wallet_address: wallet,
      unlocks_at: new Date(Date.now() + data.lockDays * 86_400_000).toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true, multiplier: multiplierForDays(data.lockDays) };
  });

/** Releases a stake once its lock period has passed. */
export const unstakeTokens = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: stake } = await context.supabase
      .from("token_stakes")
      .select("id, unlocks_at, released_at")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!stake || stake.released_at) throw new Error("That stake is no longer active.");
    if (new Date(stake.unlocks_at).getTime() > Date.now()) {
      throw new Error("This stake is still locked.");
    }

    const { error } = await context.supabase
      .from("token_stakes")
      .update({ released_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
