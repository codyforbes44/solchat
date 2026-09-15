import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Coins, Droplets, Gauge, Landmark, Map as MapIcon, Hash, LogOut, Menu, MessagesSquare, Radar, Search, Settings, Wallet } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { ensureProfile } from "@/lib/solchat.functions";
import { shortAddress } from "@/lib/solchat";
import { Identicon } from "./Identicon";
import { NewDmDialog } from "./NewDmDialog";
import { SolLogo } from "./SolLogo";
import { useConversations, useMyProfile, useProfiles, useRooms } from "./useSolChatData";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function ChatShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const bootstrap = useServerFn(ensureProfile);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  // Close the mobile drawer whenever navigation lands somewhere new.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nav = (
    <nav className="sol-scroll min-h-0 flex-1 overflow-y-auto px-2 py-4">
      <Link
        to="/oracle"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm bg-sol-gradient">
          <Radar className="size-3.5 text-primary-foreground" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Solscribe</span>
        <span className="shrink-0 font-mono text-[9px] uppercase tracking-widest text-mint">
          live
        </span>
      </Link>

      <Link
        to="/pulse"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-1.5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Gauge className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Solana Pulse</span>
      </Link>

      <Link
        to="/explorer"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Search className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Address explorer</span>
      </Link>




      <Link
        to="/wallet"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Wallet className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Your wallet</span>
      </Link>

      <Link
        to="/token-wallet"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-1.5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Coins className="size-3.5 text-mint" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">$SOLCHAT wallet</span>
      </Link>

      <Link
        to="/governance"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Landmark className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Governance</span>
      </Link>

      <Link
        to="/forum"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <MessagesSquare className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Forum</span>
      </Link>

      <Link
        to="/faucet-log"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-1.5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <Droplets className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Faucet activity</span>
      </Link>

      <Link
        to="/roadmap"
        activeProps={{ className: "border-primary bg-accent text-foreground" }}
        className="mb-5 flex items-center gap-2.5 rounded-sm border border-border bg-card px-2 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-border">
          <MapIcon className="size-3.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">Roadmap</span>
      </Link>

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
              className="flex items-center gap-2 rounded-sm px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground md:py-1.5"
            >
              <Hash className="size-3.5 shrink-0 text-primary" />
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
                className="flex items-center gap-2 rounded-sm px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground md:py-1.5"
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
  );

  const account = (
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
                  <Wallet className="size-3 shrink-0 text-mint" />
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
            className="shrink-0 p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Settings className="size-4" />
          </Link>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            className="shrink-0 p-1 text-muted-foreground transition-colors hover:text-destructive"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      ) : (
        <p className="font-mono text-xs text-muted-foreground">Loading account…</p>
      )}
    </div>
  );

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="border-b border-border px-4 py-4">
          <Link to="/">
            <SolLogo size={26} />
          </Link>
        </div>
        {nav}
        {account}
      </aside>

      <main className="flex min-w-0 flex-1 flex-col sol-grid">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-b border-border bg-sidebar px-3 py-2.5 md:hidden">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger
              aria-label="Open menu"
              className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-[85vw] max-w-xs flex-col gap-0 border-border bg-sidebar p-0"
            >
              <div className="border-b border-border px-4 py-4">
                <SheetTitle asChild>
                  <span>
                    <SolLogo size={24} />
                  </span>
                </SheetTitle>
              </div>
              {nav}
              {account}
            </SheetContent>
          </Sheet>
          <SolLogo size={22} />
        </div>

        {children}
      </main>
    </div>
  );
}
