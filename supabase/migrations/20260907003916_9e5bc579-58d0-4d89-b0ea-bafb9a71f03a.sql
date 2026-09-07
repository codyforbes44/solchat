ALTER TABLE public.room_messages
  ADD COLUMN reply_to uuid NULL REFERENCES public.room_messages(id) ON DELETE SET NULL;

ALTER TABLE public.dm_messages
  ADD COLUMN reply_to uuid NULL REFERENCES public.dm_messages(id) ON DELETE SET NULL;

CREATE INDEX room_messages_reply_to_idx ON public.room_messages (reply_to);
CREATE INDEX dm_messages_reply_to_idx ON public.dm_messages (reply_to);