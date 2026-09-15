/**
 * Off-chain staking: members commit an amount of $SOLCHAT for a lock period and
 * get extra voting weight. Tokens stay in the member's own wallet — the commitment
 * is only valid while their linked wallet still holds at least what they staked,
 * which is checked against Solana every time it matters.
 */
export const STAKE_TIERS = [
  { days: 30, multiplier: 1.25 },
  { days: 90, multiplier: 1.5 },
  { days: 180, multiplier: 2 },
] as const;

export type StakeTier = (typeof STAKE_TIERS)[number];

/** Voting multiplier for a lock length, falling back to the nearest lower tier. */
export function multiplierForDays(days: number): number {
  let multiplier = 1;
  for (const tier of STAKE_TIERS) {
    if (days >= tier.days) multiplier = tier.multiplier;
  }
  return multiplier;
}

/**
 * Reward points accrue while a stake is locked — 10% a year, pro-rated by how far
 * through the lock it is. Points are a record of contribution; no payouts happen
 * until a reward pool is funded.
 */
export function rewardPoints(
  amount: number,
  lockDays: number,
  stakedAtIso: string,
  now = Date.now(),
): number {
  const elapsed = Math.max(0, now - new Date(stakedAtIso).getTime());
  const full = lockDays * 86_400_000;
  const progress = full > 0 ? Math.min(1, elapsed / full) : 0;
  return Math.round(amount * (lockDays / 365) * 0.1 * progress * 100) / 100;
}
