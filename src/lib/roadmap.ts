export type MilestoneStatus = "shipped" | "building" | "next" | "planned";

export type Milestone = {
  id: string;
  phase: string;
  title: string;
  window: string;
  /** Target completion date, used to work out what's live and what's next. */
  target: string;
  summary: string;
  items: string[];
  /** Set when a phase has actually shipped, regardless of its target date. */
  status?: MilestoneStatus;
};

/**
 * $SOLCHAT roadmap. Dates are targets, not promises — edit freely.
 * Status is derived at render time so the page always shows what's next.
 */
export const ROADMAP: Milestone[] = [
  {
    id: "phase-1",
    phase: "Phase 1",
    title: "Wallet-native chat",
    window: "Q3 2026",
    target: "2026-09-01",
    summary: "The core product: rooms, direct messages and a wallet linked to your handle.",
    items: [
      "Public rooms with live messages, timestamps and replies",
      "Direct messages between members",
      "Link any Solana wallet by signing a message",
      "Explorer links on every address and signature",
    ],
  },
  {
    id: "phase-1-5",
    phase: "Phase 1.5",
    title: "Wallet-native chat, on-chain",
    window: "Q3 2026",
    target: "2026-09-07",
    status: "shipped",
    summary:
      "Delivered: messages can be written permanently to Solana, and $SOLCHAT moves inside the conversation.",
    items: [
      "Write any message to Solana as a signed memo transaction",
      "Confirmed messages carry their transaction signature and explorer link",
      "Live SOL and $SOLCHAT balances beside every room",
      "Send $SOLCHAT to a member from a message, and swap in-room via Jupiter",
    ],
  },
  {
    id: "phase-2",
    phase: "Phase 2",
    title: "On-chain intelligence",
    window: "Q4 2026",
    target: "2026-12-15",
    summary: "Solscribe reads the chain with you — balances, holdings and network conditions.",
    items: [
      "Solscribe answers questions about your own wallet",
      "Solana Pulse: throughput, fees, epoch and live prices",
      "Wallet explorer for any address",
      "Token watchlists with price alerts in chat",
    ],
  },
  {
    id: "phase-3",
    phase: "Phase 3",
    title: "$SOLCHAT token utility",
    window: "Q3 2026",
    target: "2026-09-15",
    status: "shipped",
    summary:
      "Delivered: the token does real work — a free drip to get started, transfers and swaps in chat, and a wallet page of your own.",
    items: [
      "Token page explaining the fixed supply, burns and live market data",
      "$SOLCHAT drip on the homepage faucet, alongside the SOL tap",
      "Send $SOLCHAT to any member from inside a room",
      "SOL ↔ $SOLCHAT swaps routed through Jupiter beside the chat",
      "A $SOLCHAT wallet page with recent transfers and a balance chart",
      "Installable app for phones and desktops",
    ],
  },
  {
    id: "phase-4",
    phase: "Phase 4",
    title: "Trade and settle in chat",
    window: "Q2 2027",
    target: "2027-06-30",
    summary: "Swaps and payment requests without leaving the conversation.",
    items: [
      "Jupiter swaps quoted and signed inside a room",
      "Payment requests and split bills between members",
      "NFT and collectible previews in messages",
      "Escrowed peer-to-peer deals",
    ],
  },
  {
    id: "phase-5",
    phase: "Phase 5",
    title: "Community governance",
    window: "Q3 2026",
    target: "2026-09-15",
    status: "shipped",
    summary:
      "Delivered: holders post proposals and vote, with each vote weighted by the $SOLCHAT in their linked wallet.",
    items: [
      "Proposals with a closing date, open to every member",
      "One vote per member per proposal, weighted by balance at vote time",
      "Live results as votes land",
      "Authors can withdraw their own proposals",
    ],
  },
  {
    id: "phase-6",
    phase: "Phase 6",
    title: "Treasury and community tooling",
    window: "Q1 2027",
    target: "2027-03-31",
    summary: "The next step after governance: spending decisions and automation.",
    items: [
      "Community treasury funding room creators",
      "Proposal outcomes executed on-chain",
      "Open API and bots for room automation",
      "Push notifications on mobile",
    ],
  },
];

/** Works out status per milestone from today's date; the first unfinished one is "next". */
export function statusFor(milestone: Milestone, now: Date, firstOpenId: string | null): MilestoneStatus {
  if (milestone.status) return milestone.status;
  const done = new Date(milestone.target).getTime() <= now.getTime();
  if (done) return "shipped";
  if (milestone.id === firstOpenId) return "building";
  return "planned";
}

export function firstOpenMilestone(now: Date): Milestone | null {
  return (
    ROADMAP.find(
      (entry) => entry.status !== "shipped" && new Date(entry.target).getTime() > now.getTime(),
    ) ?? null
  );
}

export function progressFor(now: Date) {
  const shipped = ROADMAP.filter(
    (entry) => entry.status === "shipped" || new Date(entry.target).getTime() <= now.getTime(),
  ).length;
  return { shipped, total: ROADMAP.length, percent: Math.round((shipped / ROADMAP.length) * 100) };
}

export function countdown(target: string, now: Date) {
  const ms = new Date(target).getTime() - now.getTime();
  if (ms <= 0) return null;
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return { days, hours, minutes, seconds };
}
