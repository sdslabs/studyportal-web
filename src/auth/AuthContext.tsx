/// Port of lib/features/auth/presentation/cubit/auth_cubit.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (v == null) throw new Error("useAuth outside AuthProvider");
  return v;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ kind: "initial" });

  const checkAuth = useCallback(async () => {
    try {
      const res = await authDataSource.checkAuth();
      if (res != null) setState({ kind: "loggedIn", token: res });
      else setState({ kind: "loggedOut", triggeredByUser: false });
    } catch (e) {
      setState({ kind: "error", error: String(e) });
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await authDataSource.signInWithGoogle();
      if (res != null) setState({ kind: "loggedIn", token: res });
      else setState({ kind: "loggedOut", triggeredByUser: false });
    } catch (e) {
      setState({ kind: "error", error: String(e) });
    }
  }, []);

  const logout = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      await authDataSource.logout();
      setState({ kind: "loggedOut", triggeredByUser: true });
    } catch (e) {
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
    const handle = () =>
      setState((prev) =>
        prev.kind === "loggedIn"
          ? { kind: "loggedOut", triggeredByUser: false }
          : prev,
      );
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
