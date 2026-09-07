import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ForumPost = {
  id: string;
  author_id: string;
  title: string;
  body: string;
  created_at: string;
  votes: number;
  voted: boolean;
  replyCount: number;
};

export type ForumReply = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
  votes: number;
  voted: boolean;
};

async function currentUserId() {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export function useForumPosts() {
  return useQuery({
    queryKey: ["forum-posts"],
    queryFn: async (): Promise<ForumPost[]> => {
      const me = await currentUserId();
      const [posts, votes, replies] = await Promise.all([
        supabase
          .from("forum_posts")
          .select("id, author_id, title, body, created_at")
          .order("created_at", { ascending: false }),
        supabase.from("forum_post_votes").select("post_id, user_id"),
        supabase.from("forum_replies").select("id, post_id"),
      ]);
      if (posts.error) throw new Error(posts.error.message);
      if (votes.error) throw new Error(votes.error.message);
      if (replies.error) throw new Error(replies.error.message);

      return (posts.data ?? []).map((post) => {
        const postVotes = (votes.data ?? []).filter((vote) => vote.post_id === post.id);
        return {
          ...post,
          votes: postVotes.length,
          voted: Boolean(me) && postVotes.some((vote) => vote.user_id === me),
          replyCount: (replies.data ?? []).filter((reply) => reply.post_id === post.id).length,
        };
      });
    },
  });
}

export function useForumPost(postId: string) {
  return useQuery({
    queryKey: ["forum-post", postId],
    queryFn: async (): Promise<{ post: ForumPost; replies: ForumReply[] } | null> => {
      const me = await currentUserId();
      const { data: post, error } = await supabase
        .from("forum_posts")
        .select("id, author_id, title, body, created_at")
        .eq("id", postId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!post) return null;

      const [postVotes, replies] = await Promise.all([
        supabase.from("forum_post_votes").select("user_id").eq("post_id", postId),
        supabase
          .from("forum_replies")
          .select("id, post_id, author_id, body, created_at")
          .eq("post_id", postId)
          .order("created_at", { ascending: true }),
      ]);
      if (postVotes.error) throw new Error(postVotes.error.message);
      if (replies.error) throw new Error(replies.error.message);

      const replyIds = (replies.data ?? []).map((reply) => reply.id);
      const replyVotes = replyIds.length
        ? await supabase.from("forum_reply_votes").select("reply_id, user_id").in("reply_id", replyIds)
        : { data: [], error: null };
      if (replyVotes.error) throw new Error(replyVotes.error.message);

      return {
        post: {
          ...post,
          votes: (postVotes.data ?? []).length,
          voted: Boolean(me) && (postVotes.data ?? []).some((vote) => vote.user_id === me),
          replyCount: replyIds.length,
        },
        replies: (replies.data ?? []).map((reply) => {
          const mine = (replyVotes.data ?? []).filter((vote) => vote.reply_id === reply.id);
          return {
            ...reply,
            votes: mine.length,
            voted: Boolean(me) && mine.some((vote) => vote.user_id === me),
          };
        }),
      };
    },
  });
}

function useForumInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["forum-posts"] });
    void queryClient.invalidateQueries({ queryKey: ["forum-post"] });
  };
}

export function useCreatePost() {
  const invalidate = useForumInvalidate();
  return useMutation({
    mutationFn: async (input: { title: string; body: string }) => {
      const me = await currentUserId();
      if (!me) throw new Error("You need to be signed in to post.");
      const { data, error } = await supabase
        .from("forum_posts")
        .insert({ author_id: me, title: input.title, body: input.body })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export function useCreateReply(postId: string) {
  const invalidate = useForumInvalidate();
  return useMutation({
    mutationFn: async (body: string) => {
      const me = await currentUserId();
      if (!me) throw new Error("You need to be signed in to reply.");
      const { error } = await supabase
        .from("forum_replies")
        .insert({ post_id: postId, author_id: me, body });
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });
}

export function useTogglePostVote() {
  const invalidate = useForumInvalidate();
  return useMutation({
    mutationFn: async (input: { postId: string; voted: boolean }) => {
      const me = await currentUserId();
      if (!me) throw new Error("You need to be signed in to upvote.");
      if (input.voted) {
        const { error } = await supabase
          .from("forum_post_votes")
          .delete()
          .eq("post_id", input.postId)
          .eq("user_id", me);
        if (error) throw new Error(error.message);
        return;
      }
      const { error } = await supabase
        .from("forum_post_votes")
        .insert({ post_id: input.postId, user_id: me });
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });
}

export function useToggleReplyVote() {
  const invalidate = useForumInvalidate();
  return useMutation({
    mutationFn: async (input: { replyId: string; voted: boolean }) => {
      const me = await currentUserId();
      if (!me) throw new Error("You need to be signed in to upvote.");
      if (input.voted) {
        const { error } = await supabase
          .from("forum_reply_votes")
          .delete()
          .eq("reply_id", input.replyId)
          .eq("user_id", me);
        if (error) throw new Error(error.message);
        return;
      }
      const { error } = await supabase
        .from("forum_reply_votes")
        .insert({ reply_id: input.replyId, user_id: me });
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });
}
