import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const addressSchema = z.object({
  address: z
    .string()
    .trim()
    .min(32, { message: "That doesn't look like a Solana address." })
    .max(44, { message: "That doesn't look like a Solana address." })
    .regex(/^[1-9A-HJ-NP-Za-km-z]+$/, { message: "That doesn't look like a Solana address." }),
});

export type FaucetResult = {
  signature: string;
  amountSol: number;
  balanceSol: number | null;
};

export type FaucetStatus = {
  amountSol: number;
  configured: boolean;
  open: boolean;
  poolSol: number | null;
  remainingTodaySol: number | null;
};

function callerKey() {
  const request = getRequest();
  const forwarded = request?.headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim() || request?.headers.get("cf-connecting-ip") || "unknown";
}

/**
 * Sends a small amount of real SOL from the project's faucet wallet.
 * One claim per address ever, one per visitor per day, plus a rolling
 * 24-hour spend cap — all enforced in the database, not just in memory.
 */
export const claimSol = createServerFn({ method: "POST" })
  .inputValidator((input) => addressSchema.parse(input))
  .handler(async ({ data }): Promise<FaucetResult> => {
    const { sendFaucetSol, FaucetUnavailableError, FAUCET_SOL, FAUCET_DAILY_CAP_SOL } =
      await import("@/lib/faucet.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const key = callerKey();
    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();

    const { data: existing } = await supabaseAdmin
      .from("faucet_claims")
      .select("address")
      .eq("address", data.address)
      .maybeSingle();
    if (existing) {
      throw new Error("This address has already received its faucet SOL.");
    }

    if (key !== "unknown") {
      const { count } = await supabaseAdmin
        .from("faucet_claims")
        .select("id", { count: "exact", head: true })
        .eq("caller_key", key)
        .gte("created_at", dayAgo);
      if ((count ?? 0) >= 1) {
        throw new Error("You've already claimed today. Try again in 24 hours.");
      }
    }

    const { data: recent } = await supabaseAdmin
      .from("faucet_claims")
      .select("amount_sol")
      .gte("created_at", dayAgo);
    const spentToday = (recent ?? []).reduce((sum, row) => sum + Number(row.amount_sol), 0);
    if (spentToday + FAUCET_SOL > FAUCET_DAILY_CAP_SOL) {
      throw new Error("The faucet has given out its daily limit. Please try again tomorrow.");
    }

    // Reserve the address first so two simultaneous claims can't both pay out.
    const { data: reserved, error: reserveError } = await supabaseAdmin
      .from("faucet_claims")
      .insert({
        address: data.address,
        caller_key: key,
        signature: "pending",
        amount_sol: FAUCET_SOL,
      })
      .select("id")
      .single();

    if (reserveError || !reserved) {
      throw new Error("This address has already received its faucet SOL.");
    }

    try {
      const result = await sendFaucetSol(data.address);
      await supabaseAdmin
        .from("faucet_claims")
        .update({ signature: result.signature })
        .eq("id", reserved.id);
      return {
        signature: result.signature,
        amountSol: result.amountSol,
        balanceSol: null,
      };
    } catch (error) {
      await supabaseAdmin.from("faucet_claims").delete().eq("id", reserved.id);
      if (error instanceof FaucetUnavailableError) {
        throw new Error(error.message);
      }
      console.error("[faucet] payout failed", error);
      throw new Error("The faucet couldn't send SOL just now. Please try again shortly.");
    }
  });

/** How much is left in the faucet, so the page can show an honest state. */
export const getFaucetStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<FaucetStatus> => {
    const { getTreasuryState, FAUCET_SOL, FAUCET_RESERVE_SOL, FAUCET_DAILY_CAP_SOL } =
      await import("@/lib/faucet.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let poolSol: number | null = null;
    let configured = true;
    try {
      poolSol = (await getTreasuryState()).balanceSol;
    } catch {
      configured = false;
    }

    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("faucet_claims")
      .select("amount_sol")
      .gte("created_at", dayAgo);
    const spentToday = (recent ?? []).reduce((sum, row) => sum + Number(row.amount_sol), 0);
    const remainingTodaySol = Math.max(0, FAUCET_DAILY_CAP_SOL - spentToday);

    return {
      amountSol: FAUCET_SOL,
      configured,
      open:
        configured &&
        poolSol !== null &&
        poolSol >= FAUCET_SOL + FAUCET_RESERVE_SOL &&
        remainingTodaySol >= FAUCET_SOL,
      poolSol,
      remainingTodaySol,
    };
  },
);

/** Current mainnet balance for an address. */
export const getMainnetBalanceFor = createServerFn({ method: "POST" })
  .inputValidator((input) => addressSchema.parse(input))
  .handler(async ({ data }): Promise<{ balanceSol: number }> => {
    const { getMainnetBalance } = await import("@/lib/faucet.server");
    return { balanceSol: await getMainnetBalance(data.address) };
  });
