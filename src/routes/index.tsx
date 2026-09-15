import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Coins,
  Droplets,
  ExternalLink,
  Gauge,
  Landmark,
  Hash,
  Lock,
  Map as MapIcon,
  MessagesSquare,
  Radar,
  Search,
  Wallet,
  Zap,
} from "lucide-react";

import { EXPLORER_HOME } from "@/lib/explorer";
import { ExplorerLookup } from "@/components/solchat/ExplorerLookup";
import { SolFaucet } from "@/components/solchat/SolFaucet";

import heroImage from "@/assets/solchat-hero.jpg";
import { PublicHeader } from "@/components/solchat/PublicHeader";
import { PublicOracle } from "@/components/solchat/PublicOracle";
import { SolLogo } from "@/components/solchat/SolLogo";
import { TokenCard } from "@/components/solchat/TokenCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SolChat — wallet-native chat for Solana" },
      {
        name: "description",
        content:
          "Public rooms, private DMs and verified wallet identity. SolChat is real-time messaging built for the Solana community.",
      },
      { property: "og:title", content: "SolChat — wallet-native chat for Solana" },
      {
        property: "og:description",
        content:
          "Public rooms, private DMs and verified wallet identity. SolChat is real-time messaging built for the Solana community.",
      },
      { property: "og:url", content: "https://solchat.live/" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/" }],
  }),
  component: Landing,
});

const features = [
  {
    icon: Hash,
    title: "Public rooms",
    body: "general, trading, dev, memes. Messages land instantly for everyone in the room, with replies threaded to what they answer.",
  },
  {
    icon: Lock,
    title: "Private DMs",
    body: "One-on-one threads visible only to the two of you. Find people by handle or wallet address.",
  },
  {
    icon: MessagesSquare,
    title: "Forum",
    body: "Longer posts and replies that stay put, with upvotes so the good threads rise.",
  },
  {
    icon: Radar,
    title: "Solscribe",
    body: "An on-chain analyst in chat. Ask about network load, any wallet, a token's holders, or a transaction — answered live.",
  },
  {
    icon: Gauge,
    title: "Solana Pulse",
    body: "Throughput, epoch progress, priority fees and token prices, refreshed straight from the chain.",
  },
  {
    icon: Search,
    title: "Address explorer",
    body: "Paste any address or signature to see balance, holdings and recent activity without leaving SolChat.",
  },
  {
    icon: Wallet,
    title: "Verified wallets",
    body: "Sign one message with any Solana wallet and your address becomes part of your identity — balance and holdings included.",
  },
  {
    icon: Droplets,
    title: "SOL & $SOLCHAT faucet",
    body: "A small, real amount of SOL plus a starter batch of $SOLCHAT, so a fresh wallet can be tested and spent from straight away.",
  },
  {
    icon: Coins,
    title: "$SOLCHAT token",
    body: "Fixed one-billion supply, live holders and price, and everything the token does in chat — sending, swapping and voting.",
  },
  {
    icon: Landmark,
    title: "Governance",
    body: "Post proposals and vote on what gets built next, weighted by the $SOLCHAT in your wallet.",
  },
  {
    icon: MapIcon,
    title: "$SOLCHAT roadmap",
    body: "Token-gated rooms, tipping, in-chat swaps and governance — with a live countdown to what ships next.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />


      <section className="relative overflow-hidden border-b border-border">
        <img
          src={heroImage}
          alt="Purple and mint light ribbons streaking across a dark field"
          width={1536}
          height={1024}
          className="absolute inset-0 size-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/70 to-background" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 md:py-40">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-mint sm:text-[11px] sm:tracking-[0.3em]">
            <Zap className="size-3.5 shrink-0" />
            realtime · solana native
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:mt-6 sm:text-5xl md:text-7xl">
            Chat at the speed of{" "}
            <span className="text-sol-gradient">Solana</span>.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            SolChat is messaging for the people building and trading on Solana. Public rooms for the
            timeline, private threads for the alpha, and a wallet address that actually proves who
            you are.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              to="/auth"
              className="rounded-sm bg-sol-gradient px-6 py-3 font-medium text-primary-foreground transition-opacity hover:opacity-90 sol-glow"
            >
              Create your handle
            </Link>
            <span className="font-mono text-xs text-muted-foreground">
              email account · wallet optional
            </span>
          </div>
        </div>
      </section>

      <section
        id="solscribe"
        className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24"
      >
        <div className="grid gap-8 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] md:items-center md:gap-12">
          <div>
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
              <Radar className="size-3.5 shrink-0" />
              live on-chain answers
            </p>
            <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight md:text-4xl">
              Ask the chain anything
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              Solscribe is SolChat's on-chain analyst. Try it right here — no account needed. It
              reads Solana live for every answer: network load and priority fees, wallet balances
              and token holdings, a mint's biggest holders, or a full breakdown of any transaction
              signature.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                to="/pulse"
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <Gauge className="size-4 text-primary" />
                Open the live Solana Pulse dashboard
              </Link>
              <Link
                to="/roadmap"
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <MapIcon className="size-4 text-primary" />
                See the $SOLCHAT roadmap
              </Link>
              <a
                href={EXPLORER_HOME}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <ExternalLink className="size-4 text-primary" />
                Open Solana Explorer
              </a>
            </div>

            <div id="token" className="scroll-mt-24">
              <TokenCard className="mt-6" />
            </div>

            <ExplorerLookup className="mt-6" />
            <div id="faucet" className="scroll-mt-24">
              <SolFaucet className="mt-4" />
            </div>
          </div>
          <PublicOracle />
        </div>
      </section>

      <section
        id="capabilities"
        className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24"
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-mint">
          everything in SolChat
        </p>
        <h2 className="mt-5 max-w-2xl font-display text-3xl font-semibold tracking-tight md:text-4xl">
          Chat, on-chain data and your wallet in one place
        </h2>
        <div className="mt-8 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-2 md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="bg-card p-6 sm:p-8">
              <feature.icon className="size-5 text-primary" />
              <h3 className="mt-5 font-display text-lg font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>


      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 md:gap-12 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              Your wallet, your name
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              Sign a single message — no transaction, no fee — and SolChat verifies the address is
              yours. From then on your handle carries the wallet next to it, and anyone can start a
              private thread with you just by pasting the address.
            </p>
            <ol className="mt-8 flex flex-col gap-4">
              {[
                "Create an account with your email",
                "Pick the handle people will see",
                "Link any Solana wallet to prove your address",
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs text-mint">0{index + 1}</span>
                  <span className="text-sm text-foreground/85">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-sm border border-border bg-card p-6 font-mono text-xs">
            <p className="text-muted-foreground"># general</p>
            <div className="mt-4 flex flex-col gap-3">
              <p>
                <span className="text-mint">@sunny</span> validator client shipped, restart when you
                can
              </p>
              <p>
                <span className="text-primary">@degenmax</span> 7xKX…gAsU verified · gm
              </p>
              <p>
                <span className="text-mint">@ana</span> moving this to a DM
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 sm:px-6 sm:py-12 md:flex-row md:items-center md:justify-between">
        <SolLogo size={22} />
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
          <Link to="/token" className="transition-colors hover:text-foreground">
            Token
          </Link>
          <Link to="/pulse" className="transition-colors hover:text-foreground">
            Pulse
          </Link>
          <Link to="/explorer" className="transition-colors hover:text-foreground">
            Explorer
          </Link>
          <Link to="/roadmap" className="transition-colors hover:text-foreground">
            Roadmap
          </Link>
          <Link to="/" hash="faucet" className="transition-colors hover:text-foreground">
            Faucet
          </Link>
          <Link to="/auth" className="transition-colors hover:text-foreground">
            Sign in
          </Link>
        </nav>
        <p className="font-mono text-[11px] text-muted-foreground">
          Built for Solana. Not affiliated with Solana Labs.
        </p>
      </footer>
    </div>
  );
}
