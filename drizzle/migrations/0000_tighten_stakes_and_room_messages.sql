DROP POLICY IF EXISTS "Stakes are viewable by signed-in users" ON public.token_stakes;
CREATE POLICY "Users view their own stakes" ON public.token_stakes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.community_stake_totals()
RETURNS TABLE(total_staked numeric, stakers integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(SUM(amount),0), COUNT(DISTINCT user_id)::int
  FROM public.token_stakes WHERE released_at IS NULL
$$;
REVOKE ALL ON FUNCTION public.community_stake_totals() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.community_stake_totals() TO authenticated;

DROP POLICY IF EXISTS "Room messages are viewable by signed-in users" ON public.room_messages;
CREATE POLICY "Room messages are viewable in existing rooms" ON public.room_messages
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id));