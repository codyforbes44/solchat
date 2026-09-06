REVOKE ALL ON FUNCTION public.is_dm_participant(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_dm_participant(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_dm_participant(uuid, uuid) TO authenticated;