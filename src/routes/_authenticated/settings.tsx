import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Wallet } from "lucide-react";
import { toast } from "sonner";

import { ChatShell } from "@/components/solchat/ChatShell";
import { useMyProfile } from "@/components/solchat/useSolChatData";
import { supabase } from "@/integrations/supabase/client";
import { getWalletChallenge, linkWallet, unlinkWallet } from "@/lib/solchat.functions";
import { connectAndSign } from "@/lib/solanaWallet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Your identity — SolChat" },
      { name: "description", content: "Set your SolChat handle and link your Solana wallet." },
      { property: "og:title", content: "Your identity — SolChat" },
      {
        property: "og:description",
        content: "Set your SolChat handle and link your Solana wallet.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const profile = useMyProfile();
  const queryClient = useQueryClient();
  const challenge = useServerFn(getWalletChallenge);
  const link = useServerFn(linkWallet);
  const unlink = useServerFn(unlinkWallet);

  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (!profile.data) return;
    setHandle(profile.data.handle);
    setDisplayName(profile.data.display_name);
  }, [profile.data]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!profile.data) throw new Error("Profile not loaded yet.");
      const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (cleanHandle.length < 3) throw new Error("Handles need at least 3 letters or numbers.");
      const { error } = await supabase
        .from("profiles")
        .update({
          handle: cleanHandle,
          display_name: displayName.trim() || cleanHandle,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.data.id);
      if (error) {
        throw new Error(
          error.code === "23505" ? "That handle is already taken." : error.message,
        );
      }
    },
    onSuccess: async () => {
      toast.success("Identity updated.");
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const connectWallet = useMutation({
    mutationFn: async () => {
      const { message } = await challenge({});
      const signed = await connectAndSign(message);
      await link({ data: { address: signed.address, signature: signed.signature } });
      return signed;
    },
    onSuccess: async (signed) => {
      toast.success(`${signed.walletName} linked.`);
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeWallet = useMutation({
    mutationFn: () => unlink({}),
    onSuccess: async () => {
      toast.success("Wallet unlinked.");
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <ChatShell>
      <div className="sol-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Your identity</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            How you show up across rooms and direct messages.
          </p>

          <section className="mt-8 rounded-sm border border-border bg-card p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              Profile
            </h2>
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="handle" className="text-xs uppercase tracking-widest">
                  Handle
                </Label>
                <Input
                  id="handle"
                  value={handle}
                  onChange={(event) => setHandle(event.target.value)}
                  className="rounded-sm border-border bg-background font-mono"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="displayName" className="text-xs uppercase tracking-widest">
                  Display name
                </Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  className="rounded-sm border-border bg-background"
                />
              </div>
              <Button
                onClick={() => saveProfile.mutate()}
                disabled={saveProfile.isPending}
                className="self-start rounded-sm bg-sol-gradient text-primary-foreground hover:opacity-90"
              >
                {saveProfile.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </section>

          <section className="mt-6 rounded-sm border border-border bg-card p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              Solana wallet
            </h2>
            {profile.data?.wallet_address ? (
              <div className="mt-4">
                <p className="flex items-center gap-2 font-mono text-sm text-mint">
                  <Wallet className="size-4" />
                  {profile.data.wallet_address}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Verified by signature. Other people can start a DM with this address.
                </p>
                <Button
                  variant="outline"
                  onClick={() => removeWallet.mutate()}
                  disabled={removeWallet.isPending}
                  className="mt-4 rounded-sm border-border"
                >
                  {removeWallet.isPending ? "Removing…" : "Unlink wallet"}
                </Button>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Link any Solana wallet — Phantom, Solflare, Backpack and friends — to prove your address. You'll sign a one-time message —
                  no transaction, no fee.
                </p>
                <Button
                  onClick={() => connectWallet.mutate()}
                  disabled={connectWallet.isPending}
                  className="mt-4 rounded-sm bg-sol-gradient text-primary-foreground hover:opacity-90"
                >
                  <Wallet className="mr-2 size-4" />
                  {connectWallet.isPending ? "Waiting for wallet…" : "Connect wallet"}
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
    </ChatShell>
  );
}
