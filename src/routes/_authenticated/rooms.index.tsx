import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ChatShell } from "@/components/solchat/ChatShell";
import { useRooms } from "@/components/solchat/useSolChatData";

export const Route = createFileRoute("/_authenticated/rooms/")({
  head: () => ({
    meta: [
      { title: "Rooms — SolChat" },
      { name: "description", content: "Public SolChat rooms for the Solana community." },
      { property: "og:title", content: "Rooms — SolChat" },
      { property: "og:description", content: "Public SolChat rooms for the Solana community." },
    ],
  }),
  component: RoomsIndex,
});

function RoomsIndex() {
  const rooms = useRooms();
  const navigate = useNavigate();
  const firstRoom = rooms.data?.[0];

  useEffect(() => {
    if (firstRoom) {
      navigate({ to: "/rooms/$roomId", params: { roomId: firstRoom.id }, replace: true });
    }
  }, [firstRoom, navigate]);

  return (
    <ChatShell>
      <div className="flex flex-1 items-center justify-center">
        <p className="font-mono text-xs text-muted-foreground">Opening SolChat…</p>
      </div>
    </ChatShell>
  );
}
