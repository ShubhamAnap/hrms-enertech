"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient, SessionUser } from "@/lib/client";
import { LoginView } from "@/components/login-view";
import { SignupView } from "@/components/signup-view";
import { AppShell, TopLevelView } from "@/components/app-shell";

type AuthMode = "signin" | "signup";

export default function Page() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [firstRun, setFirstRun] = useState(false);
  const [allowSignup, setAllowSignup] = useState(false);
  const [initialView, setInitialView] = useState<TopLevelView>("dashboard");

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const gmailConnected = params.get("gmail_connected");
    const gmailError = params.get("gmail_error");
    if (gmailConnected) {
      toast.success(`Gmail connected: ${gmailConnected}`);
      setInitialView("settings");
      window.history.replaceState({}, "", "/");
    } else if (gmailError) {
      toast.error(`Gmail connection failed: ${gmailError}`);
      setInitialView("settings");
      window.history.replaceState({}, "", "/");
    }

    apiClient
      .me()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    apiClient
      .authStatus()
      .then((s) => {
        if (!cancelled) {
          setFirstRun(s.firstRun);
          setAllowSignup(s.allowSignup);
          if (s.firstRun) setMode("signup");
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading Enertech HR OS…</p>
      </div>
    );
  }

  if (!user) {
    if (mode === "signup" && allowSignup) {
      return (
        <SignupView
          firstRun={firstRun}
          onSignup={setUser}
          onBackToSignIn={() => setMode("signin")}
        />
      );
    }
    return (
      <LoginView
        onLogin={setUser}
        firstRun={firstRun}
        onSignUp={allowSignup ? () => setMode("signup") : undefined}
      />
    );
  }

  return (
    <AppShell
      user={user}
      initialView={initialView}
      onUserChange={setUser}
      onLogout={() => {
        setUser(null);
        setMode("signin");
      }}
    />
  );
}
