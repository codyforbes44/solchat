import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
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

export type TokenFaucetStatus = {
  amountTokens: number;
  configured: boolean;
  open: boolean;
  poolTokens: number | null;
  remainingTodayTokens: number;
  walletAddress: string | null;
};

export type TokenFaucetResult = { signature: string; amountTokens: number };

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

/**
 * Sends a small amount of real $SOLCHAT from the project's faucet wallet.
 * One claim per address ever, one per visitor per day, plus a rolling
 * 24-hour cap — all enforced in the database.
 */
export const claimSolchat = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    addressSchema
      .extend({
        /** Set when the claim came from inside a chat room, so the drip can be attributed. */
        roomId: z.string().uuid().optional(),
        source: z.string().trim().max(40).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<TokenFaucetResult> => {
    const { sendFaucetTokens, TokenFaucetUnavailableError, FAUCET_TOKEN_AMOUNT, FAUCET_TOKEN_DAILY_CAP } =
      await import("@/lib/faucetToken.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const key = callerKey();
    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();

    const { data: existing } = await supabaseAdmin
      .from("faucet_token_claims")
      .select("address")
      .eq("address", data.address)
      .maybeSingle();
    if (existing) throw new Error("This address has already received its $SOLCHAT.");

    if (key !== "unknown") {
      const { count } = await supabaseAdmin
        .from("faucet_token_claims")
        .select("id", { count: "exact", head: true })
        .eq("caller_key", key)
        .gte("created_at", dayAgo);
      if ((count ?? 0) >= 1) {
        throw new Error("You've already claimed $SOLCHAT today. Try again in 24 hours.");
      }
    }

    const { data: recent } = await supabaseAdmin
      .from("faucet_token_claims")
      .select("amount_tokens")
      .gte("created_at", dayAgo);
    const givenToday = (recent ?? []).reduce((sum, row) => sum + Number(row.amount_tokens), 0);
    if (givenToday + FAUCET_TOKEN_AMOUNT > FAUCET_TOKEN_DAILY_CAP) {
      throw new Error("The $SOLCHAT drip has hit its daily limit. Please try again tomorrow.");
    }

    const { data: reserved, error: reserveError } = await supabaseAdmin
      .from("faucet_token_claims")
      .insert({
        address: data.address,
        caller_key: key,
        signature: "pending",
        amount_tokens: FAUCET_TOKEN_AMOUNT,
        room_id: data.roomId ?? null,
        source: data.roomId ? "room" : (data.source ?? "homepage"),
      })
      .select("id")
      .single();
    if (reserveError || !reserved) {
      throw new Error("This address has already received its $SOLCHAT.");
    }

    try {
      const result = await sendFaucetTokens(data.address);
      await supabaseAdmin
        .from("faucet_token_claims")
        .update({ signature: result.signature })
        .eq("id", reserved.id);
      return result;
    } catch (error) {
      await supabaseAdmin.from("faucet_token_claims").delete().eq("id", reserved.id);
      if (error instanceof TokenFaucetUnavailableError) throw new Error(error.message);
      console.error("[faucet] token payout failed", error);
      throw new Error("The drip couldn't send $SOLCHAT just now. Please try again shortly.");
    }
  });

/** Whether the $SOLCHAT drip has tokens to give away right now. */
export const getTokenFaucetStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<TokenFaucetStatus> => {
    const { getTokenTreasuryState, FAUCET_TOKEN_AMOUNT, FAUCET_TOKEN_DAILY_CAP } = await import(
      "@/lib/faucetToken.server"
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let poolTokens: number | null = null;
    let walletAddress: string | null = null;
    let configured = true;
    try {
      const state = await getTokenTreasuryState();
      poolTokens = state.tokenBalance;
      walletAddress = state.walletAddress;
    } catch {
      configured = false;
    }

    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("faucet_token_claims")
      .select("amount_tokens")
      .gte("created_at", dayAgo);
    const givenToday = (recent ?? []).reduce((sum, row) => sum + Number(row.amount_tokens), 0);
    const remainingTodayTokens = Math.max(0, FAUCET_TOKEN_DAILY_CAP - givenToday);

    return {
      amountTokens: FAUCET_TOKEN_AMOUNT,
      configured,
      open:
        configured &&
        poolTokens !== null &&
        poolTokens >= FAUCET_TOKEN_AMOUNT &&
        remainingTodayTokens >= FAUCET_TOKEN_AMOUNT,
      poolTokens,
      remainingTodayTokens,
      walletAddress,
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

export type FaucetClaimRow = {
  id: string;
  address: string;
  amountSol: number;
  signature: string;
  createdAt: string;
};

export type FaucetLedger = {
  fetchedAt: string;
  totalClaims: number;
  totalSol: number;
  claims24h: number;
  sol24h: number;
  uniqueVisitors: number;
  poolSol: number | null;
  configured: boolean;
  amountSol: number;
  dailyCapSol: number;
  remainingTodaySol: number;
  recent: FaucetClaimRow[];
  /** $SOLCHAT drip totals, alongside the SOL numbers. */
  tokenTotalClaims: number;
  tokenTotal: number;
  token24h: number;
  tokenPool: number | null;
  tokenAmount: number;
  tokenDailyCap: number;
  tokenRemainingToday: number;
  tokenWalletAddress: string | null;
  tokenRecent: Array<{
    id: string;
    address: string;
    amountTokens: number;
    signature: string;
    createdAt: string;
    /** Where the claim came from: a room name, or "Homepage". */
    source: string;
  }>;
  /** Which rooms the drip is most active in. */
  tokenBySource: Array<{ source: string; claims: number; tokens: number }>;
};

/** Faucet usage overview for signed-in members: totals plus recent payouts. */
export const getFaucetLedger = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<FaucetLedger> => {
    const { getTreasuryState, FAUCET_SOL, FAUCET_DAILY_CAP_SOL } = await import(
      "@/lib/faucet.server"
    );
    const { getTokenTreasuryState, FAUCET_TOKEN_AMOUNT, FAUCET_TOKEN_DAILY_CAP } = await import(
      "@/lib/faucetToken.server"
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data, error } = await supabaseAdmin
      .from("faucet_claims")
      .select("id, address, amount_sol, signature, created_at, caller_key")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    const dayAgo = Date.now() - 24 * 60 * 60_000;
    const recentRows = rows.filter((row) => new Date(row.created_at).getTime() >= dayAgo);
    const sum = (list: typeof rows) => list.reduce((total, row) => total + Number(row.amount_sol), 0);
    const sol24h = sum(recentRows);

    let poolSol: number | null = null;
    let configured = true;
    try {
      poolSol = (await getTreasuryState()).balanceSol;
    } catch {
      configured = false;
    }

    const { data: tokenData } = await supabaseAdmin
      .from("faucet_token_claims")
      .select("id, address, amount_tokens, signature, created_at, room_id, source")
      .order("created_at", { ascending: false })
      .limit(500);
    const tokenRows = tokenData ?? [];

    // Name each claim's origin: the room it came from, or the page.
    const roomIds = [...new Set(tokenRows.map((row) => row.room_id).filter(Boolean))] as string[];
    const roomNames = new Map<string, string>();
    if (roomIds.length > 0) {
      const { data: rooms } = await supabaseAdmin
        .from("rooms")
        .select("id, name")
        .in("id", roomIds);
      for (const room of rooms ?? []) roomNames.set(room.id, `#${room.name}`);
    }
    const sourceOf = (row: (typeof tokenRows)[number]) =>
      (row.room_id ? roomNames.get(row.room_id) : null) ??
      (row.source === "room" ? "A room" : "Homepage");

    const bySource = new Map<string, { claims: number; tokens: number }>();
    for (const row of tokenRows) {
      const label = sourceOf(row);
      const entry = bySource.get(label) ?? { claims: 0, tokens: 0 };
      entry.claims += 1;
      entry.tokens += Number(row.amount_tokens);
      bySource.set(label, entry);
    }
    const tokenSum = (list: typeof tokenRows) =>
      list.reduce((total, row) => total + Number(row.amount_tokens), 0);
    const token24h = tokenSum(
      tokenRows.filter((row) => new Date(row.created_at).getTime() >= dayAgo),
    );

    let tokenPool: number | null = null;
    let tokenWalletAddress: string | null = null;
    try {
      const state = await getTokenTreasuryState();
      tokenPool = state.tokenBalance;
      tokenWalletAddress = state.walletAddress;
    } catch {
      tokenPool = null;
    }

    return {
      tokenTotalClaims: tokenRows.length,
      tokenTotal: tokenSum(tokenRows),
      token24h,
      tokenPool,
      tokenAmount: FAUCET_TOKEN_AMOUNT,
      tokenDailyCap: FAUCET_TOKEN_DAILY_CAP,
      tokenRemainingToday: Math.max(0, FAUCET_TOKEN_DAILY_CAP - token24h),
      tokenWalletAddress,
      tokenRecent: tokenRows.slice(0, 50).map((row) => ({
        id: row.id,
        address: row.address,
        amountTokens: Number(row.amount_tokens),
        signature: row.signature,
        createdAt: row.created_at,
        source: sourceOf(row),
      })),
      tokenBySource: [...bySource.entries()]
        .map(([source, entry]) => ({ source, ...entry }))
        .sort((a, b) => b.tokens - a.tokens),
      fetchedAt: new Date().toISOString(),
      totalClaims: rows.length,
      totalSol: sum(rows),
      claims24h: recentRows.length,
      sol24h,
      // Distinct visitors, counted without ever exposing their network address.
      uniqueVisitors: new Set(
        rows.map((row) => row.caller_key).filter((key) => key && key !== "unknown"),
      ).size,
      poolSol,
      configured,
      amountSol: FAUCET_SOL,
      dailyCapSol: FAUCET_DAILY_CAP_SOL,
      remainingTodaySol: Math.max(0, FAUCET_DAILY_CAP_SOL - sol24h),
      recent: rows.slice(0, 100).map((row) => ({
        id: row.id,
        address: row.address,
        amountSol: Number(row.amount_sol),
        signature: row.signature,
        createdAt: row.created_at,
      })),
    };
  });
