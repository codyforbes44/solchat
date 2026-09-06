import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function slugifyHandle(raw: string) {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 16);
  return cleaned.length >= 3 ? cleaned : `sol${Math.random().toString(36).slice(2, 8)}`;
}

/** Creates the caller's profile row on first sign-in, then returns it. */
export const ensureProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;

    const existing = await supabase
      .from("profiles")
      .select("id, handle, display_name, avatar_url, wallet_address")
      .eq("id", userId)
      .maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) return existing.data;

    const email = typeof claims?.email === "string" ? claims.email : "";
    const base = slugifyHandle(email.split("@")[0] ?? "");

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const handle = attempt === 0 ? base : `${base}${Math.random().toString(36).slice(2, 5)}`;
      const inserted = await supabase
        .from("profiles")
        .insert({ id: userId, handle, display_name: handle })
        .select("id, handle, display_name, avatar_url, wallet_address")
        .maybeSingle();
      if (!inserted.error && inserted.data) return inserted.data;
      // 23505 = unique violation on handle; try another suffix.
      if (inserted.error && inserted.error.code !== "23505") {
        throw new Error(inserted.error.message);
      }
    }
    throw new Error("Could not create a SolChat handle. Please try again.");
  });

/** Issues a one-time message for the wallet to sign. */
export const getWalletChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const nonce = crypto.randomUUID().replace(/-/g, "");
    const { error } = await context.supabase
      .schema("public")
      .rpc("noop_placeholder" as never)
      .then(() => ({ error: null as { message: string } | null }))
      .catch(() => ({ error: null as { message: string } | null }));
    if (error) throw new Error(error.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("wallet_nonces").delete().eq("user_id", context.userId);
    const saved = await supabaseAdmin
      .from("wallet_nonces")
      .insert({ user_id: context.userId, nonce })
      .select("nonce")
      .maybeSingle();
    if (saved.error) throw new Error(saved.error.message);

    return {
      nonce,
      message: `SolChat wants to verify your wallet.\n\nNonce: ${nonce}`,
    };
  });

/** Verifies the signed challenge and attaches the wallet to the caller's profile. */
export const linkWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { address: string; signature: string }) => {
    if (!input?.address || !input?.signature) throw new Error("Missing wallet signature.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nacl = (await import("tweetnacl")).default;
    const bs58 = (await import("bs58")).default;

    const row = await supabaseAdmin
      .from("wallet_nonces")
      .select("nonce, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (row.error) throw new Error(row.error.message);
    if (!row.data) throw new Error("Wallet challenge expired. Please try again.");
    if (Date.now() - new Date(row.data.created_at).getTime() > 5 * 60 * 1000) {
      throw new Error("Wallet challenge expired. Please try again.");
    }

    const message = `SolChat wants to verify your wallet.\n\nNonce: ${row.data.nonce}`;
    let valid = false;
    try {
      valid = nacl.sign.detached.verify(
        new TextEncoder().encode(message),
        bs58.decode(data.signature),
        bs58.decode(data.address),
      );
    } catch {
      valid = false;
    }
    if (!valid) throw new Error("That signature doesn't match the wallet.");

    const taken = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("wallet_address", data.address)
      .neq("id", context.userId)
      .maybeSingle();
    if (taken.error) throw new Error(taken.error.message);
    if (taken.data) throw new Error("That wallet is already linked to another SolChat account.");

    const updated = await context.supabase
      .from("profiles")
      .update({ wallet_address: data.address, updated_at: new Date().toISOString() })
      .eq("id", context.userId)
      .select("wallet_address")
      .maybeSingle();
    if (updated.error) throw new Error(updated.error.message);

    await supabaseAdmin.from("wallet_nonces").delete().eq("user_id", context.userId);
    return { wallet_address: data.address };
  });

export const unlinkWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ wallet_address: null, updated_at: new Date().toISOString() })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Finds a person by handle or wallet address and opens (or reuses) a DM thread. */
export const startDirectMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query: string }) => {
    const query = (input?.query ?? "").trim();
    if (!query) throw new Error("Enter a handle or wallet address.");
    return { query };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const term = data.query.replace(/^@/, "");

    const match = await supabase
      .from("profiles")
      .select("id, handle")
      .or(`handle.eq.${term},wallet_address.eq.${term}`)
      .maybeSingle();
    if (match.error) throw new Error(match.error.message);
    if (!match.data) throw new Error("Nobody on SolChat matches that handle or wallet.");
    if (match.data.id === userId) throw new Error("You can't DM yourself.");

    const [userA, userB] = [userId, match.data.id].sort();
    const existing = await supabase
      .from("dm_conversations")
      .select("id")
      .eq("user_a", userA)
      .eq("user_b", userB)
      .maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) return { id: existing.data.id, handle: match.data.handle };

    const created = await supabase
      .from("dm_conversations")
      .insert({ user_a: userA, user_b: userB })
      .select("id")
      .maybeSingle();
    if (created.error) throw new Error(created.error.message);
    if (!created.data) throw new Error("Could not open that conversation.");
    return { id: created.data.id, handle: match.data.handle };
  });
