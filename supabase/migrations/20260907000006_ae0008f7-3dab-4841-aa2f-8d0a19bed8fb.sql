CREATE TABLE public.forum_posts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.forum_posts TO authenticated;
GRANT ALL ON public.forum_posts TO service_role;

ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Forum posts are viewable by signed-in users"
  ON public.forum_posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create their own forum posts"
  ON public.forum_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Users update their own forum posts"
  ON public.forum_posts FOR UPDATE TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Users delete their own forum posts"
  ON public.forum_posts FOR DELETE TO authenticated USING (auth.uid() = author_id);

CREATE TABLE public.forum_replies (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.forum_replies TO authenticated;
GRANT ALL ON public.forum_replies TO service_role;

ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Forum replies are viewable by signed-in users"
  ON public.forum_replies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create their own forum replies"
  ON public.forum_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Users update their own forum replies"
  ON public.forum_replies FOR UPDATE TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Users delete their own forum replies"
  ON public.forum_replies FOR DELETE TO authenticated USING (auth.uid() = author_id);

CREATE TABLE public.forum_post_votes (
  post_id uuid NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.forum_post_votes TO authenticated;
GRANT ALL ON public.forum_post_votes TO service_role;

ALTER TABLE public.forum_post_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Post votes are viewable by signed-in users"
  ON public.forum_post_votes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users add their own post votes"
  ON public.forum_post_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove their own post votes"
  ON public.forum_post_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.forum_reply_votes (
  reply_id uuid NOT NULL REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (reply_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.forum_reply_votes TO authenticated;
GRANT ALL ON public.forum_reply_votes TO service_role;

ALTER TABLE public.forum_reply_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reply votes are viewable by signed-in users"
  ON public.forum_reply_votes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users add their own reply votes"
  ON public.forum_reply_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove their own reply votes"
  ON public.forum_reply_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX forum_replies_post_id_idx ON public.forum_replies (post_id);
CREATE INDEX forum_posts_created_at_idx ON public.forum_posts (created_at DESC);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_forum_posts_updated_at BEFORE UPDATE ON public.forum_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_forum_replies_updated_at BEFORE UPDATE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();