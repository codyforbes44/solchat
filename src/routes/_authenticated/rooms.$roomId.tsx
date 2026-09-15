import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ChatShell } from "@/components/solchat/ChatShell";
import { MessageStream } from "@/components/solchat/MessageStream";
import { RoomDrip } from "@/components/solchat/RoomDrip";
import { TokenWalletPanel } from "@/components/solchat/TokenWalletPanel";
import { useMyProfile, useProfiles, useRooms } from "@/components/solchat/useSolChatData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { SOLCHAT_TOKEN } from "@/lib/token";

export const Route = createFileRoute("/_authenticated/rooms/$roomId")({
  head: () => ({
    meta: [
      { title: "Room — SolChat" },
      { name: "description", content: "Talk live in a public SolChat room and send $SOLCHAT in a message." },
      { property: "og:title", content: "Room — SolChat" },
      {
        property: "og:description",
        content: "Talk live in a public SolChat room and send $SOLCHAT in a message.",
      },
    ],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  const rooms = useRooms();
  const profile = useMyProfile();
  const profiles = useProfiles();
  const queryClient = useQueryClient();
  const room = rooms.data?.find((item) => item.id === roomId);

  const [panelOpen, setPanelOpen] = useState(false);
  const [recipientId, setRecipientId] = useState<string | undefined>(undefined);

  const members = useMemo(
    () => Object.values(profiles.data ?? {}).filter((member) => member.id !== profile.data?.id),
    [profiles.data, profile.data?.id],
  );

  async function postTip(body: string) {
    if (!profile.data) return;
    const { error } = await supabase
      .from("room_messages")
      .insert({ room_id: roomId, sender_id: profile.data.id, body });
    if (error) {
      toast.error(error.message);
      return;
    }
    setPanelOpen(false);
    void queryClient.invalidateQueries({ queryKey: ["messages", "room", roomId] });
  }

  function openPanel(id?: string) {
    setRecipientId(id);
    setPanelOpen(true);
  }

  return (
    <ChatShell>
      {profile.data ? (
        <div className="flex min-h-0 flex-1">
          <MessageStream
            kind="room"
            threadId={roomId}
            myId={profile.data.id}
            title={`#${room?.name ?? "room"}`}
            subtitle={room?.description ?? "Public room"}
            placeholder={`Message #${room?.name ?? "room"}`}
            onSendTokens={openPanel}
            allowOnChain
          />

          <aside className="sol-scroll hidden w-72 shrink-0 flex-col gap-3 overflow-y-auto border-l border-border bg-surface/40 p-3 xl:flex">
            <TokenWalletPanel
              members={members}
              defaultRecipientId={recipientId}
              onSent={postTip}
            />
            <RoomDrip
              roomId={roomId}
              roomName={room?.name ?? "room"}
              walletAddress={profile.data.wallet_address ?? null}
            />
          </aside>

          <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
            <DialogContent className="max-w-sm border-border bg-sidebar">
              <DialogHeader>
                <DialogTitle className="font-display text-base">
                  {SOLCHAT_TOKEN.symbol} wallet
                </DialogTitle>
              </DialogHeader>
              <TokenWalletPanel
                members={members}
                defaultRecipientId={recipientId}
                onSent={postTip}
              />
              <RoomDrip
                roomId={roomId}
                roomName={room?.name ?? "room"}
                walletAddress={profile.data.wallet_address ?? null}
              />
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <p className="font-mono text-xs text-muted-foreground">Loading room…</p>
        </div>
      )}
    </ChatShell>
  );
}
