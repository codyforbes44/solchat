import { createServerFn } from "@tanstack/react-start";

/**
 * Public, read-only snapshot of Solana network state for the dashboard.
 * Everything here is already-public chain data, so no auth is required.
 */
export const getChainSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getNetworkPulse, getPriorityFeeSnapshot }, { getTokenPrices }] = await Promise.all([
    import("@/lib/quicknode.server"),
    import("@/lib/prices.server"),
  ]);

  const [pulse, fees, prices] = await Promise.all([
    getNetworkPulse(),
    getPriorityFeeSnapshot().catch(() => ({ samples: 0 })),
    getTokenPrices(),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    pulse,
    fees: fees as {
      samples: number;
      minMicroLamports?: number;
      medianMicroLamports?: number;
      p90MicroLamports?: number;
      maxMicroLamports?: number;
    },
    prices,
  };
});
