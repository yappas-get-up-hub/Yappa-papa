import { Navigate, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { useAuth } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/", "/login", "/privacy", "/terms"]);

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = useLocation({ select: (location) => location.pathname });
  const isPublic = PUBLIC_PATHS.has(pathname);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (!user && !isPublic) {
    return <Navigate to="/login" replace />;
  }

  if (user && pathname === "/login") {
    return <Navigate to="/feed" replace />;
  }

  return children;
}
