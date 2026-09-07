CREATE TABLE public.faucet_claims (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  address text NOT NULL UNIQUE,
  caller_key text,
  signature text NOT NULL,
  amount_sol numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.faucet_claims TO service_role;

ALTER TABLE public.faucet_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No client access to faucet claims"
  ON public.faucet_claims FOR SELECT TO authenticated USING (false);

CREATE INDEX faucet_claims_created_at_idx ON public.faucet_claims (created_at DESC);
CREATE INDEX faucet_claims_caller_key_idx ON public.faucet_claims (caller_key, created_at DESC);