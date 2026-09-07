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

function callerKey() {
  const request = getRequest();
  const forwarded = request?.headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim() || request?.headers.get("cf-connecting-ip") || "unknown";
}

/**
 * Sends a small amount of Solana devnet (test) SOL to any address. Rate limited
 * per visitor and per address; devnet only, so nothing of value moves.
 */
export const claimDevnetSol = createServerFn({ method: "POST" })
  .inputValidator((input) => addressSchema.parse(input))
  .handler(async ({ data }): Promise<FaucetResult> => {
    const { requestDevnetAirdrop, takeFaucetSlot } = await import("@/lib/faucet.server");

    for (const key of [`ip:${callerKey()}`, `addr:${data.address}`]) {
      const slot = takeFaucetSlot(key);
      if (!slot.allowed) {
        const minutes = Math.max(1, Math.ceil(slot.retryAfterMs / 60_000));
        throw new Error(
          `You've claimed test SOL recently. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        );
      }
    }

    try {
      return await requestDevnetAirdrop(data.address);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      console.error("[faucet] devnet airdrop failed:", detail);
      if (/limit|rate|429/i.test(detail)) {
        throw new Error(
          "The public devnet faucet is busy right now. Wait a minute and try again.",
        );
      }
      throw new Error("The devnet faucet couldn't send test SOL just now. Try again shortly.");
    }
  });

/** Current devnet balance for an address, so visitors can watch it arrive. */
export const getDevnetBalanceFor = createServerFn({ method: "POST" })
  .inputValidator((input) => addressSchema.parse(input))
  .handler(async ({ data }): Promise<{ balanceSol: number }> => {
    const { getDevnetBalance } = await import("@/lib/faucet.server");
    return { balanceSol: await getDevnetBalance(data.address) };
  });
