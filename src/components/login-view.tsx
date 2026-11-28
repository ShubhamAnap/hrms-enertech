"use client";

import { FormEvent, useState } from "react";
import { Loader2, LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient, SessionUser } from "@/lib/client";
import { APP_BY, APP_COMPANY, APP_NAME, APP_TAGLINE, APP_WEBSITE, APP_WEBSITE_URL } from "@/lib/constants";

export function LoginView({
  onLogin,
  onSignUp,
  firstRun = false,
}: {
  onLogin: (user: SessionUser) => void;
  onSignUp?: () => void;
  firstRun?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await apiClient.login(email, password);
      toast.success(`Welcome back, ${user.name}`);
      onLogin(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-100 via-background to-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/api/settings/logo" alt="Enertech" className="mb-4 h-16 w-16 rounded-2xl object-contain shadow-md" />
          <h1 className="text-2xl font-bold tracking-tight text-primary">{APP_NAME}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{APP_TAGLINE}</p>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-primary/80">{APP_BY}</p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-semibold">HR Portal Sign In</h2>
          <p className="mt-1 text-sm text-muted-foreground">Sign in with your Enertech HR account.</p>

          {firstRun && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-sm text-primary">
              <UserPlus className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                No accounts exist yet.{" "}
                <button type="button" onClick={onSignUp} className="font-semibold underline underline-offset-2">
                  Create HR Admin Account
                </button>
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="hr@enertechups.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          {onSignUp && !firstRun && (
            <div className="mt-6 text-center text-sm text-muted-foreground">
              New team member?{" "}
              <button type="button" onClick={onSignUp} className="font-medium text-primary underline-offset-4 hover:underline">
                Sign up
              </button>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          {APP_COMPANY} ·{" "}
          <a href={APP_WEBSITE_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
            {APP_WEBSITE}
          </a>
        </p>
      </div>
    </div>
  );
}
