import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { auth, isFirebaseConfigured } from "@/lib/firebase";

interface AuthValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  configured: boolean;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

function authErrorMessage(err: unknown): string {
  const code = typeof err === "object" && err && "code" in err ? String(err.code) : "";
  if (code === "auth/popup-closed-by-user") return "Sign-in canceled.";
  if (code === "auth/unauthorized-domain") {
    return "This domain isn’t authorized in Firebase yet.";
  }
  if (err instanceof Error) return err.message;
  return "Sign-in failed. Try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const finish = (next: User | null) => {
      if (cancelled) return;
      setUser(next);
      setLoading(false);
    };
    // Redirect result can hang on blocked third-party scripts; don't gate the UI on it.
    void getRedirectResult(auth).catch((err) => {
      if (!cancelled) setError(authErrorMessage(err));
    });
    // Clears "Loading…" once Auth has a definitive currentUser (or none).
    void auth.authStateReady().then(() => {
      if (!cancelled && auth) finish(auth.currentUser);
    });
    // Safety net so a stuck redirect/iframe can't leave AuthGate on Loading forever.
    const timeout = window.setTimeout(() => {
      if (!cancelled && auth) finish(auth.currentUser);
    }, 8000);
    const unsub = onAuthStateChanged(auth, (next) => finish(next));
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      unsub();
    };
  }, []);

  const signInWithGoogleFn = useCallback(async () => {
    setError(null);
    if (!auth) {
      setError("Firebase isn’t configured for this environment yet.");
      throw new Error("Firebase isn’t configured");
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = typeof err === "object" && err && "code" in err ? String(err.code) : "";
      if (code === "auth/popup-blocked") {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setError(authErrorMessage(redirectErr));
          throw redirectErr;
        }
      }
      setError(authErrorMessage(err));
      throw err;
    }
  }, []);

  const logOut = useCallback(async () => {
    setError(null);
    if (!auth) return;
    await signOut(auth);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      error,
      configured: isFirebaseConfigured,
      signInWithGoogle: signInWithGoogleFn,
      logOut,
      clearError: () => setError(null),
    }),
    [user, loading, error, signInWithGoogleFn, logOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
