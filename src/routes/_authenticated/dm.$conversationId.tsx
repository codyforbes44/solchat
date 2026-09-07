import { createFileRoute } from "@tanstack/react-router";

import { ChatShell } from "@/components/solchat/ChatShell";
import { MessageStream } from "@/components/solchat/MessageStream";
import {
  useConversations,
  useMyProfile,
  useProfiles,
} from "@/components/solchat/useSolChatData";
import { shortAddress } from "@/lib/solchat";

export const Route = createFileRoute("/_authenticated/dm/$conversationId")({
  head: () => ({
    meta: [
      { title: "Direct message — SolChat" },
      { name: "description", content: "A private one-on-one SolChat conversation." },
      { property: "og:title", content: "Direct message — SolChat" },
      { property: "og:description", content: "A private one-on-one SolChat conversation." },
    ],
  }),
  component: DmPage,
});

function DmPage() {
  const { conversationId } = Route.useParams();
  const profile = useMyProfile();
  const profiles = useProfiles();
  const conversations = useConversations(profile.data?.id);

  const conversation = conversations.data?.find((item) => item.id === conversationId);
  const other = conversation ? profiles.data?.[conversation.otherId] : undefined;
  const name = other?.display_name || other?.handle || "conversation";

  return (
    <ChatShell>
      {profile.data ? (
        <MessageStream
          kind="dm"
          threadId={conversationId}
          myId={profile.data.id}
          title={name}
          subtitle={
            other?.wallet_address
              ? `@${other.handle} · ${shortAddress(other.wallet_address)}`
              : other
                ? `@${other.handle} · private`
                : "Private conversation"
          }
          placeholder={`Message ${name}`}
          allowOnChain
        />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <p className="font-mono text-xs text-muted-foreground">Loading conversation…</p>
        </div>
      )}
    </ChatShell>
  );
}
