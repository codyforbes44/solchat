CREATE TABLE public.token_supply_snapshots (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  captured_on date NOT NULL UNIQUE,
  total_supply numeric NOT NULL,
  circulating_supply numeric NOT NULL,
  burned_supply numeric NOT NULL DEFAULT 0,
  holders integer NOT NULL DEFAULT 0,
  price_usd numeric,
  market_cap_usd numeric,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.token_supply_snapshots TO anon;
GRANT SELECT ON public.token_supply_snapshots TO authenticated;
GRANT ALL ON public.token_supply_snapshots TO service_role;

ALTER TABLE public.token_supply_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Supply snapshots are public"
  ON public.token_supply_snapshots FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TABLE public.faucet_token_claims (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  address text NOT NULL,
  caller_key text,
  signature text NOT NULL,
  amount_tokens numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX faucet_token_claims_address_key ON public.faucet_token_claims (address);
CREATE INDEX faucet_token_claims_created_at_idx ON public.faucet_token_claims (created_at DESC);

GRANT ALL ON public.faucet_token_claims TO service_role;

ALTER TABLE public.faucet_token_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No client access to token faucet claims"
  ON public.faucet_token_claims FOR SELECT
  TO authenticated
  USING (false);

CREATE TABLE public.governance_proposals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  closes_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX governance_proposals_created_at_idx ON public.governance_proposals (created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.governance_proposals TO authenticated;
GRANT ALL ON public.governance_proposals TO service_role;

ALTER TABLE public.governance_proposals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Proposals are viewable by signed-in users"
  ON public.governance_proposals FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users create their own proposals"
  ON public.governance_proposals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "Users update their own proposals"
  ON public.governance_proposals FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "Users delete their own proposals"
  ON public.governance_proposals FOR DELETE
  TO authenticated
  USING (auth.uid() = author_id);

CREATE TRIGGER update_governance_proposals_updated_at
  BEFORE UPDATE ON public.governance_proposals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.governance_votes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  proposal_id uuid NOT NULL REFERENCES public.governance_proposals(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  choice text NOT NULL,
  weight numeric NOT NULL DEFAULT 0,
  wallet_address text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (proposal_id, voter_id)
);

GRANT SELECT, INSERT ON public.governance_votes TO authenticated;
GRANT ALL ON public.governance_votes TO service_role;

ALTER TABLE public.governance_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Votes are viewable by signed-in users"
  ON public.governance_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users cast their own votes"
  ON public.governance_votes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = voter_id AND choice IN ('yes', 'no'));