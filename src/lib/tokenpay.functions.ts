import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SOLCHAT_TOKEN } from "@/lib/token";

const WSOL_MINT = "So11111111111111111111111111111111111111112";

export type TokenWallet =
  | { linked: false }
  | {
      linked: true;
      address: string;
      solBalance: number;
      tokenBalance: number;
      tokenDecimals: number;
      tokenPriceUsd: number | null;
      solPriceUsd: number | null;
      fetchedAt: string;
    };

/** SOL + $SOLCHAT balance for the signed-in member's linked wallet. */
export const getMyTokenWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TokenWallet> => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .select("wallet_address")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const address = profile?.wallet_address;
    if (!address) return { linked: false };

    const { rpc, lamportsToSol } = await import("@/lib/quicknode.server");

    const [lamports, tokenAccounts, supply, prices] = await Promise.all([
      rpc<{ value: number }>("getBalance", [address]),
      rpc<{
        value: Array<{
          account: { data: { parsed: { info: { tokenAmount: { uiAmount: number | null; decimals: number } } } } };
        }>;
      }>("getTokenAccountsByOwner", [address, { mint: SOLCHAT_TOKEN.mint }, { encoding: "jsonParsed" }]).catch(
        () => ({ value: [] as never[] }),
      ),
      rpc<{ value: { decimals: number } }>("getTokenSupply", [SOLCHAT_TOKEN.mint]).catch(() => ({
        value: { decimals: 6 },
      })),
      fetch(`https://lite-api.jup.ag/price/v3?ids=${SOLCHAT_TOKEN.mint},${WSOL_MINT}`, {
        headers: { accept: "application/json" },
        cache: "no-store",
      })
        .then((response) =>
          response.ok
            ? (response.json() as Promise<Record<string, { usdPrice?: number } | undefined>>)
            : ({} as Record<string, { usdPrice?: number } | undefined>),
        )
        .catch(() => ({}) as Record<string, { usdPrice?: number } | undefined>),
    ]);

    const tokenBalance = tokenAccounts.value.reduce(
      (total, entry) => total + (entry.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
      0,
    );

    return {
      linked: true,
      address,
      solBalance: lamportsToSol(lamports.value),
      tokenBalance,
      tokenDecimals: supply.value.decimals,
      tokenPriceUsd: prices[SOLCHAT_TOKEN.mint]?.usdPrice ?? null,
      solPriceUsd: prices[WSOL_MINT]?.usdPrice ?? null,
      fetchedAt: new Date().toISOString(),
    };
  });

/** Fresh blockhash so the browser can build a transfer the wallet will accept. */
export const getTransferContext = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ recipient: z.string().min(32).max(44) }).parse(input))
  .handler(async ({ data }) => {
    const { rpc } = await import("@/lib/quicknode.server");
    const [blockhash, supply] = await Promise.all([
      rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>("getLatestBlockhash", [
        { commitment: "finalized" },
      ]),
      rpc<{ value: { decimals: number } }>("getTokenSupply", [SOLCHAT_TOKEN.mint]).catch(() => ({
        value: { decimals: 6 },
      })),
    ]);
    return {
      recipient: data.recipient,
      blockhash: blockhash.value.blockhash,
      lastValidBlockHeight: blockhash.value.lastValidBlockHeight,
      decimals: supply.value.decimals,
    };
  });

export type SwapQuote = {
  transaction: string;
  inAmount: number;
  outAmount: number;
  priceImpactPercent: number | null;
};

/**
 * Jupiter swap between SOL and $SOLCHAT. Returns an unsigned transaction the
 * member's wallet signs and submits — SolChat never touches their keys.
 */
export const buildSolchatSwap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userAddress: z.string().min(32).max(44),
        direction: z.enum(["buy", "sell"]),
        amount: z.number().positive(),
        slippageBps: z.number().int().min(10).max(2000).default(150),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<SwapQuote> => {
    const { rpc } = await import("@/lib/quicknode.server");
    const decimals =
      data.direction === "buy"
        ? 9
        : (
            await rpc<{ value: { decimals: number } }>("getTokenSupply", [SOLCHAT_TOKEN.mint]).catch(() => ({
              value: { decimals: 6 },
            }))
          ).value.decimals;

    const inputMint = data.direction === "buy" ? WSOL_MINT : SOLCHAT_TOKEN.mint;
    const outputMint = data.direction === "buy" ? SOLCHAT_TOKEN.mint : WSOL_MINT;
    const rawAmount = BigInt(Math.round(data.amount * 10 ** decimals));
    if (rawAmount <= 0n) throw new Error("Amount is too small to swap.");

    const quoteResponse = await fetch(
      `https://lite-api.jup.ag/swap/v1/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${rawAmount}&slippageBps=${data.slippageBps}&restrictIntermediateTokens=true`,
      { headers: { accept: "application/json" }, cache: "no-store" },
    );
    if (!quoteResponse.ok) {
      throw new Error("No route available for that amount right now. Try a different size.");
    }
    const quote = (await quoteResponse.json()) as {
      inAmount: string;
      outAmount: string;
      priceImpactPct?: string;
    };

    const swapResponse = await fetch("https://lite-api.jup.ag/swap/v1/swap", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        quoteResponse: quote,
        userPublicKey: data.userAddress,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: "medium" } },
      }),
    });
    if (!swapResponse.ok) {
      const detail = await swapResponse.text().catch(() => "");
      throw new Error(`Swap build failed${detail ? `: ${detail.slice(0, 160)}` : ""}`);
    }
    const swap = (await swapResponse.json()) as { swapTransaction?: string };
    if (!swap.swapTransaction) throw new Error("Swap build failed. Please try again.");

    const outDecimals = data.direction === "buy" ? 6 : 9;
    return {
      transaction: swap.swapTransaction,
      inAmount: Number(quote.inAmount) / 10 ** decimals,
      outAmount: Number(quote.outAmount) / 10 ** outDecimals,
      priceImpactPercent: quote.priceImpactPct ? Number(quote.priceImpactPct) * 100 : null,
    };
  });

/** Waits for a submitted signature to land so the chat only shows real transfers. */
export const confirmSignature = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ signature: z.string().min(32) }).parse(input))
  .handler(async ({ data }) => {
    const { rpc } = await import("@/lib/quicknode.server");
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const statuses = await rpc<{
        value: Array<{ confirmationStatus?: string; err?: unknown } | null>;
      }>("getSignatureStatuses", [[data.signature], { searchTransactionHistory: true }]).catch(() => ({
        value: [null],
      }));
      const status = statuses.value[0];
      if (status?.err) throw new Error("The transaction failed on-chain.");
      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
        return { confirmed: true, signature: data.signature };
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    return { confirmed: false, signature: data.signature };
  });

/** Fresh blockhash for a wallet-signed memo transaction (on-chain messages). */
export const getBlockhash = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { rpc } = await import("@/lib/quicknode.server");
    const latest = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>(
      "getLatestBlockhash",
      [{ commitment: "finalized" }],
    );
    return {
      blockhash: latest.value.blockhash,
      lastValidBlockHeight: latest.value.lastValidBlockHeight,
    };
  });
