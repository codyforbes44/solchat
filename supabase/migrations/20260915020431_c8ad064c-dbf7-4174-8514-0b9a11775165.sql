ALTER TABLE public.faucet_token_claims
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'homepage';

CREATE INDEX IF NOT EXISTS faucet_token_claims_room_idx ON public.faucet_token_claims(room_id);

CREATE TABLE public.token_stakes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  lock_days integer NOT NULL DEFAULT 30,
  wallet_address text,
  unlocks_at timestamp with time zone NOT NULL,
  released_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX token_stakes_user_idx ON public.token_stakes(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.token_stakes TO authenticated;
GRANT ALL ON public.token_stakes TO service_role;

ALTER TABLE public.token_stakes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Stakes are viewable by signed-in users"
  ON public.token_stakes FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users create their own stakes"
  ON public.token_stakes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update their own stakes"
  ON public.token_stakes FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users remove their own stakes"
  ON public.token_stakes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_token_stakes_updated_at
  BEFORE UPDATE ON public.token_stakes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();