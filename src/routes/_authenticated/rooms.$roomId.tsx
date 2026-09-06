import { createFileRoute } from "@tanstack/react-router";

import { ChatShell } from "@/components/solchat/ChatShell";
import { MessageStream } from "@/components/solchat/MessageStream";
import { useMyProfile, useRooms } from "@/components/solchat/useSolChatData";

export const Route = createFileRoute("/_authenticated/rooms/$roomId")({
  head: () => ({
    meta: [
      { title: "Room — SolChat" },
      { name: "description", content: "Talk live in a public SolChat room." },
      { property: "og:title", content: "Room — SolChat" },
      { property: "og:description", content: "Talk live in a public SolChat room." },
    ],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  const rooms = useRooms();
  const profile = useMyProfile();
  const room = rooms.data?.find((item) => item.id === roomId);

  return (
    <ChatShell>
      {profile.data ? (
        <MessageStream
          kind="room"
          threadId={roomId}
          myId={profile.data.id}
          title={`#${room?.name ?? "room"}`}
          subtitle={room?.description ?? "Public room"}
          placeholder={`Message #${room?.name ?? "room"}`}
        />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <p className="font-mono text-xs text-muted-foreground">Loading room…</p>
        </div>
      )}
    </ChatShell>
  );
}
