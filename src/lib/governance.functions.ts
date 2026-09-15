import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SOLCHAT_TOKEN } from "@/lib/token";

export type Proposal = {
  id: string;
  authorId: string;
  title: string;
  body: string;
  closesAt: string;
  createdAt: string;
  yesWeight: number;
  noWeight: number;
  voters: number;
  myChoice: "yes" | "no" | null;
  mine: boolean;
};

/** Every proposal with live, balance-weighted results. */
export const listProposals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Proposal[]> => {
    const { data: proposals, error } = await context.supabase
      .from("governance_proposals")
      .select("id, author_id, title, body, closes_at, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);

    const { data: votes } = await context.supabase
      .from("governance_votes")
      .select("proposal_id, voter_id, choice, weight");

    return (proposals ?? []).map((proposal) => {
      const own = (votes ?? []).filter((vote) => vote.proposal_id === proposal.id);
      const weightFor = (choice: string) =>
        own
          .filter((vote) => vote.choice === choice)
          .reduce((total, vote) => total + Number(vote.weight), 0);
      const mineVote = own.find((vote) => vote.voter_id === context.userId);
      return {
        id: proposal.id,
        authorId: proposal.author_id,
        title: proposal.title,
        body: proposal.body,
        closesAt: proposal.closes_at,
        createdAt: proposal.created_at,
        yesWeight: weightFor("yes"),
        noWeight: weightFor("no"),
        voters: own.length,
        myChoice: (mineVote?.choice as "yes" | "no" | undefined) ?? null,
        mine: proposal.author_id === context.userId,
      };
    });
  });

/** Opens a proposal for the community to vote on. */
export const createProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        title: z.string().trim().min(6).max(140),
        body: z.string().trim().min(10).max(4000),
        days: z.number().int().min(1).max(30).default(7),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const closesAt = new Date(Date.now() + data.days * 86_400_000).toISOString();
    const { data: row, error } = await context.supabase
      .from("governance_proposals")
      .insert({
        author_id: context.userId,
        title: data.title,
        body: data.body,
        closes_at: closesAt,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

/** Removes a proposal the signed-in member opened. */
export const withdrawProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("governance_proposals")
      .delete()
      .eq("id", data.id)
      .eq("author_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Records one vote per member per proposal. The voting weight is the member's
 * $SOLCHAT balance read from Solana at the moment they vote, so it can't be
 * claimed by the browser.
 */
export const castVote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ proposalId: z.string().uuid(), choice: z.enum(["yes", "no"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: proposal, error: proposalError } = await context.supabase
      .from("governance_proposals")
      .select("id, closes_at")
      .eq("id", data.proposalId)
      .maybeSingle();
    if (proposalError) throw new Error(proposalError.message);
    if (!proposal) throw new Error("That proposal no longer exists.");
    if (new Date(proposal.closes_at).getTime() <= Date.now()) {
      throw new Error("Voting on this proposal has closed.");
    }

    const { data: profile } = await context.supabase
      .from("profiles")
      .select("wallet_address")
      .eq("id", context.userId)
      .maybeSingle();
    const wallet = profile?.wallet_address;
    if (!wallet) {
      throw new Error(`Link a Solana wallet holding ${SOLCHAT_TOKEN.symbol} before voting.`);
    }

    const { rpc } = await import("@/lib/quicknode.server");
    const accounts = await rpc<{
      value: Array<{
        account: { data: { parsed: { info: { tokenAmount: { uiAmount: number | null } } } } };
      }>;
    }>("getTokenAccountsByOwner", [
      wallet,
      { mint: SOLCHAT_TOKEN.mint },
      { encoding: "jsonParsed" },
    ]).catch(() => ({ value: [] as never[] }));

    const weight = accounts.value.reduce(
      (total, entry) => total + (entry.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
      0,
    );
    if (weight <= 0) {
      throw new Error(`You need some ${SOLCHAT_TOKEN.symbol} in your linked wallet to vote.`);
    }

    const { error } = await context.supabase.from("governance_votes").insert({
      proposal_id: data.proposalId,
      voter_id: context.userId,
      choice: data.choice,
      weight,
      wallet_address: wallet,
    });
    if (error) {
      throw new Error(
        error.code === "23505" || error.message.includes("duplicate")
          ? "You've already voted on this proposal."
          : error.message,
      );
    }
    return { weight };
  });
