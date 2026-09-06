import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/solchat";

export function useMyProfile() {
  return useQuery({
    queryKey: ["my-profile"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("id, handle, display_name, avatar_url, wallet_address")
        .eq("id", auth.user.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async (): Promise<Record<string, Profile>> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, handle, display_name, avatar_url, wallet_address");
      if (error) throw new Error(error.message);
      return Object.fromEntries((data ?? []).map((p) => [p.id, p as Profile]));
    },
    staleTime: 30_000,
  });
}

export function useRooms() {
  return useQuery({
    queryKey: ["rooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("id, slug, name, description, position")
        .order("position");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export function useConversations(myId: string | undefined) {
  return useQuery({
    queryKey: ["conversations", myId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dm_conversations")
        .select("id, user_a, user_b, last_message_at")
        .order("last_message_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        lastMessageAt: row.last_message_at,
        otherId: row.user_a === myId ? row.user_b : row.user_a,
      }));
    },
  });
}
