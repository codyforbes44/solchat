import { Link } from "@tanstack/react-router";
import { Coins, Droplets, Gauge, Map as MapIcon, Radar, Search } from "lucide-react";

import { SolLogo } from "./SolLogo";

const links = [
  { to: "/token", label: "Token", icon: Coins },
  { to: "/pulse", label: "Pulse", icon: Gauge },
  { to: "/explorer", label: "Explorer", icon: Search },
  { to: "/roadmap", label: "Roadmap", icon: MapIcon },
] as const;

/** Shared top navigation for every page a visitor can reach without signing in. */
export function PublicHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link to="/" className="shrink-0">
          <SolLogo size={26} />
        </Link>

        <nav className="sol-scroll -mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1">
          <Link
            to="/"
            hash="solscribe"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-transparent px-2 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-border hover:text-foreground"
          >
            <Radar className="size-3.5 text-primary" />
            Solscribe
          </Link>
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              activeProps={{ className: "border-border text-foreground" }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-transparent px-2 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-border hover:text-foreground"
            >
              <link.icon className="size-3.5 text-primary" />
              {link.label}
            </Link>
          ))}
          <Link
            to="/"
            hash="faucet"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-transparent px-2 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-border hover:text-foreground"
          >
            <Droplets className="size-3.5 text-primary" />
            Faucet
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/auth"
            className="hidden font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            Sign in
          </Link>
          <Link
            to="/auth"
            className="rounded-sm bg-sol-gradient px-3 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:px-4"
          >
            Enter SolChat
          </Link>
        </div>
      </div>
    </header>
  );
}
