import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Yappas" },
      {
        name: "description",
        content: "Sign in with Google to join Yappas — a dining journal for friends.",
      },
      { property: "og:title", content: "Sign in — Yappas" },
      {
        property: "og:description",
        content: "Sign in with Google to join Yappas — a dining journal for friends.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignInPage,
});

function SignInPage() {
  const { signInWithGoogle, error, clearError } = useAuth();
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-background px-2 sm:px-3">
      <div className="w-full max-w-sm text-center">
        <Logo />
        <p className="mt-3 text-sm font-medium text-primary">Private for now</p>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight">
          Sign in to Yappas
        </h1>

        <Button
          type="button"
          className="mt-3.5 h-12 w-full rounded-full text-base"
          disabled={busy}
          onClick={async () => {
            clearError();
            setBusy(true);
            try {
              await signInWithGoogle();
            } catch {
              setBusy(false);
            }
          }}
        >
          {busy ? "Opening Google…" : "Continue with Google"}
        </Button>

        {error ? (
          <p className="mt-4 text-sm text-destructive" role="status">
            {error}
          </p>
        ) : (
          <p className="mt-4 text-xs text-muted-foreground">
            By continuing, you agree to access Yappas with your Google account.
          </p>
        )}
      </div>
    </div>
  );
}
