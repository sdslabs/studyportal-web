/// Port of lib/features/auth/presentation/cubit/auth_cubit.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { authDataSource } from "./authDataSource";

export type AuthState =
  | { kind: "initial" }
  | { kind: "loading" }
  | { kind: "loggedIn"; token: string }
  | { kind: "loggedOut"; triggeredByUser: boolean }
  | { kind: "error"; error: string };

interface AuthValue {
  state: AuthState;
  checkAuth(): Promise<void>;
  signInWithGoogle(): Promise<void>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useOptionalAuth(): AuthValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (v == null) throw new Error("useAuth outside AuthProvider");
  return v;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ kind: "initial" });
  const generation = useRef(0);
  const checking = useRef<Promise<void> | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const checkAuth = useCallback((): Promise<void> => {
    if (checking.current) return checking.current;
    const requestGeneration = ++generation.current;
    setState(prev => prev.kind === "loggedIn" ? prev : { kind: "loading" });
    const pending = (async () => {
      try {
        const res = await authDataSource.checkAuth();
        if (!mounted.current || requestGeneration !== generation.current) return;
        setState((prev) => res == null
          ? { kind: "loggedOut", triggeredByUser: false }
          : prev.kind === "loggedIn" && prev.token === res
            ? prev
            : { kind: "loggedIn", token: res });
      } catch (e) {
        if (mounted.current && requestGeneration === generation.current)
          setState({ kind: "error", error: e instanceof Error ? e.message : String(e) });
      }
    })();
    checking.current = pending;
    void pending.finally(() => {
      if (checking.current === pending) checking.current = null;
    });
    return pending;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const requestGeneration = ++generation.current;
    checking.current = null;
    setState({ kind: "loading" });
    try {
      const res = await authDataSource.signInWithGoogle();
      if (!mounted.current || requestGeneration !== generation.current) return;
      if (res != null) setState({ kind: "loggedIn", token: res });
      else setState({ kind: "loggedOut", triggeredByUser: false });
    } catch (e) {
      if (mounted.current && requestGeneration === generation.current)
        setState({ kind: "error", error: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const logout = useCallback(async () => {
    const requestGeneration = ++generation.current;
    checking.current = null;
    setState({ kind: "loading" });
    try {
      await authDataSource.logout();
      if (!mounted.current || requestGeneration !== generation.current) return;
      setState({ kind: "loggedOut", triggeredByUser: true });
    } catch (e) {
      if (mounted.current && requestGeneration === generation.current)
        setState({ kind: "error", error: `Unexpected error: ${String(e)}` });
    }
  }, []);

  // Auto-check token on startup, like ..checkAuth() in main.dart.
  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  // Global 401 handler: when any authenticated API call returns 401, the
  // HTTP client dispatches an "unauthorized" event. Reset to loggedOut here
  // so the login screen appears immediately rather than leaving the user on
  // a broken logged-in screen with failing API calls.
  useEffect(() => {
    const handle = () => {
      generation.current++;
      checking.current = null;
      setState((prev) =>
        prev.kind === "loggedOut" ? prev : { kind: "loggedOut", triggeredByUser: false },
      );
    };
    window.addEventListener("unauthorized", handle);
    return () => window.removeEventListener("unauthorized", handle);
  }, []);

  return (
    <AuthContext.Provider
      value={{ state, checkAuth, signInWithGoogle, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
