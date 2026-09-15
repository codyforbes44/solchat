import { createFileRoute } from "@tanstack/react-router";

import { SOLCHAT_TOKEN } from "@/lib/token";
import { SOLCHAT_LAUNCH_SUPPLY } from "@/lib/tokenstats.functions";

/**
 * Records one $SOLCHAT supply snapshot per day so the token page can draw a
 * real history. Called by the scheduler with the shared cron secret.
 */
export const Route = createFileRoute("/api/public/token-snapshot")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["LOVABLE_CRON_SECRET"];
        const provided =
          request.headers.get("x-cron-secret") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (!secret || provided !== secret) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { rpc } = await import("@/lib/quicknode.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const supply = await rpc<{ value: { uiAmount: number | null } }>("getTokenSupply", [
          SOLCHAT_TOKEN.mint,
        ]).catch(() => null);
        if (!supply) return new Response("Supply unavailable", { status: 503 });

        const holders = await rpc<Array<unknown>>("getProgramAccounts", [
          "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
          {
            encoding: "base64",
            dataSlice: { offset: 0, length: 0 },
            filters: [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: SOLCHAT_TOKEN.mint } }],
          },
        ])
          .then((accounts) => accounts.length)
          .catch(() => 0);

        const price = await fetch(`https://lite-api.jup.ag/price/v3?ids=${SOLCHAT_TOKEN.mint}`, {
          headers: { accept: "application/json" },
          cache: "no-store",
        })
          .then((response) =>
            response.ok
              ? (response.json() as Promise<Record<string, { usdPrice?: number } | undefined>>)
              : ({} as Record<string, { usdPrice?: number } | undefined>),
          )
          .then((body) => body[SOLCHAT_TOKEN.mint]?.usdPrice ?? null)
          .catch(() => null);

        const totalSupply = supply.value.uiAmount ?? 0;
        const burned = Math.max(0, SOLCHAT_LAUNCH_SUPPLY - totalSupply);

        const { error } = await supabaseAdmin.from("token_supply_snapshots").upsert(
          {
            captured_on: new Date().toISOString().slice(0, 10),
            total_supply: totalSupply,
            circulating_supply: totalSupply,
            burned_supply: burned,
            holders,
            price_usd: price,
            market_cap_usd: price === null ? null : totalSupply * price,
          },
          { onConflict: "captured_on" },
        );
        if (error) return new Response(error.message, { status: 500 });

        return Response.json({ ok: true, totalSupply, burned, holders, price });
      },
    },
  },
});
