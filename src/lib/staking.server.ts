import type { SupabaseClient } from "@supabase/supabase-js";

import { SOLCHAT_TOKEN } from "@/lib/token";
import { multiplierForDays } from "@/lib/staking";

/** Live $SOLCHAT balance for a wallet, read from Solana. */
export async function walletTokenBalance(wallet: string): Promise<number> {
  const { rpc } = await import("@/lib/quicknode.server");
  const accounts = await rpc<{
    value: Array<{
      account: { data: { parsed: { info: { tokenAmount: { uiAmount: number | null } } } } };
    }>;
  }>("getTokenAccountsByOwner", [
    wallet,
    { mint: SOLCHAT_TOKEN.mint },
    { encoding: "jsonParsed" },
  ]).catch(() => ({ value: [] as never[] }));

  return accounts.value.reduce(
    (total, entry) => total + (entry.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
    0,
  );
}

export type ActiveStake = {
  id: string;
  amount: number;
  lockDays: number;
  createdAt: string;
  unlocksAt: string;
};

/** Stakes that are still locked or unlocked but not yet released. */
export async function activeStakes(
  supabase: SupabaseClient,
  userId: string,
): Promise<ActiveStake[]> {
  const { data } = await supabase
    .from("token_stakes")
    .select("id, amount, lock_days, created_at, unlocks_at")
    .eq("user_id", userId)
    .is("released_at", null)
    .order("created_at", { ascending: false });

  return (data ?? []).map((row) => ({
    id: row.id as string,
    amount: Number(row.amount),
    lockDays: Number(row.lock_days),
    createdAt: row.created_at as string,
    unlocksAt: row.unlocks_at as string,
  }));
}

/**
 * Extra voting weight from staking, capped by what the wallet actually holds so a
 * member can't stake more than once over the same tokens.
 */
export function stakeBonus(stakes: ActiveStake[], balance: number): number {
  let remaining = balance;
  let bonus = 0;
  for (const stake of stakes) {
    const backed = Math.min(stake.amount, remaining);
    if (backed <= 0) break;
    remaining -= backed;
    bonus += backed * (multiplierForDays(stake.lockDays) - 1);
  }
  return Math.round(bonus * 1_000_000) / 1_000_000;
}
