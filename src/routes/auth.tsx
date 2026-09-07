import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { SolLogo } from "@/components/solchat/SolLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in to SolChat" },
      {
        name: "description",
        content: "Create a SolChat account or sign in to join public rooms and private DMs.",
      },
      { property: "og:title", content: "Sign in to SolChat" },
      {
        property: "og:description",
        content: "Create a SolChat account or sign in to join public rooms and private DMs.",
      },
      { property: "og:url", content: "https://solchat.live/auth" },
      { property: "og:image", content: "https://solchat.live/og-image.jpg" },
      { name: "twitter:image", content: "https://solchat.live/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://solchat.live/auth" }],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setCheckEmail(true);
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      navigate({ to: "/rooms" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed. Try email instead.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/rooms" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 sol-grid">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center">
          <SolLogo size={30} />
        </Link>

        <div className="rounded-sm border border-border bg-card p-6 sol-glow">
          {checkEmail ? (
            <div className="text-center">
              <h1 className="font-display text-lg font-semibold">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a confirmation link to{" "}
                <span className="font-mono text-foreground">{email}</span>. Click it to activate
                your SolChat account, then sign in.
              </p>
              <Button
                variant="outline"
                className="mt-5 w-full rounded-sm border-border"
                onClick={() => {
                  setCheckEmail(false);
                  setMode("signin");
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="font-display text-lg font-semibold">
                {mode === "signin" ? "Sign in to SolChat" : "Create your SolChat account"}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                Wallet linking comes after — your account works either way.
              </p>

              <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email" className="text-xs uppercase tracking-widest">
                    Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="rounded-sm border-border bg-background font-mono text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password" className="text-xs uppercase tracking-widest">
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="rounded-sm border-border bg-background font-mono text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={busy}
                  className="rounded-sm bg-sol-gradient text-primary-foreground hover:opacity-90"
                >
                  {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
                </Button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  or
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                variant="outline"
                disabled={busy}
                onClick={google}
                className="w-full rounded-sm border-border"
              >
                Continue with Google
              </Button>

              <p className="mt-5 text-center text-xs text-muted-foreground">
                {mode === "signin" ? "New to SolChat?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                  className="font-medium text-primary hover:underline"
                >
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
