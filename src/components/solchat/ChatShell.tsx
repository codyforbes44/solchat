import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Hash, LogOut, Settings, Wallet } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { ensureProfile } from "@/lib/solchat.functions";
import { shortAddress } from "@/lib/solchat";
import { Identicon } from "./Identicon";
import { NewDmDialog } from "./NewDmDialog";
import { SolLogo } from "./SolLogo";
import { useConversations, useMyProfile, useProfiles, useRooms } from "./useSolChatData";

export function ChatShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const bootstrap = useServerFn(ensureProfile);

  const profile = useMyProfile();
  const profiles = useProfiles();
  const rooms = useRooms();
  const conversations = useConversations(profile.data?.id);

  // First sign-in has no profile row yet: create it, then refetch.
  useEffect(() => {
    if (profile.isLoading || profile.data) return;
    let cancelled = false;
    void bootstrap({}).then(() => {
      if (!cancelled) void queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    });
    return () => {
      cancelled = true;
    };
  }, [profile.isLoading, profile.data, bootstrap, queryClient]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="border-b border-border px-4 py-4">
          <Link to="/">
            <SolLogo size={26} />
          </Link>
        </div>

        <nav className="sol-scroll min-h-0 flex-1 overflow-y-auto px-2 py-4">
          <p className="px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Rooms
          </p>
          <ul className="flex flex-col gap-0.5">
            {(rooms.data ?? []).map((room) => (
              <li key={room.id}>
                <Link
                  to="/rooms/$roomId"
                  params={{ roomId: room.id }}
                  activeProps={{ className: "bg-accent text-foreground" }}
                  className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                >
                  <Hash className="size-3.5 text-primary" />
                  <span className="truncate font-mono">{room.name}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between px-2 pb-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Direct
            </p>
            <NewDmDialog />
          </div>
          <ul className="flex flex-col gap-0.5">
            {(conversations.data ?? []).map((conversation) => {
              const other = profiles.data?.[conversation.otherId];
              const name = other?.display_name || other?.handle || "anon";
              return (
                <li key={conversation.id}>
                  <Link
                    to="/dm/$conversationId"
                    params={{ conversationId: conversation.id }}
                    activeProps={{ className: "bg-accent text-foreground" }}
                    className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                  >
                    <Identicon id={conversation.otherId} label={name} size={20} />
                    <span className="truncate">{name}</span>
                  </Link>
                </li>
              );
            })}
            {conversations.data?.length === 0 ? (
              <li className="px-2 py-1 text-xs text-muted-foreground">
                No conversations yet — use + to start one.
              </li>
            ) : null}
          </ul>
        </nav>

        <div className="border-t border-border p-3">
          {profile.data ? (
            <div className="flex items-center gap-2.5">
              <Identicon
                id={profile.data.id}
                label={profile.data.display_name || profile.data.handle}
                size={34}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {profile.data.display_name || profile.data.handle}
                </p>
                <p className="flex items-center gap-1 truncate font-mono text-[10px] text-muted-foreground">
                  {profile.data.wallet_address ? (
                    <>
                      <Wallet className="size-3 text-mint" />
                      {shortAddress(profile.data.wallet_address)}
                    </>
                  ) : (
                    <>@{profile.data.handle}</>
                  )}
                </p>
              </div>
              <Link
                to="/settings"
                aria-label="Settings"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <Settings className="size-4" />
              </Link>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                className="text-muted-foreground transition-colors hover:text-destructive"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Loading account…</p>
          )}
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col sol-grid">{children}</main>
    </div>
  );
}
