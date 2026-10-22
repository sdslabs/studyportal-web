/// Ports of lib/core/platform/google_authenticator_web.dart and
/// lib/features/auth/data/datasources/auth_remote_datasource.dart.
///
/// OAuth is now fully server-side. Clicking "Sign in with Google" redirects
/// the browser to the backend, which handles the Ueberauth OAuth flow and
/// issues a JWT stored in an HttpOnly cookie on success. The JWT is never
/// accessible to JavaScript — the browser sends the cookie automatically on
/// every API call that uses `credentials: "include"`.
import { BACKEND_URL, MOCK_BACKEND } from "../theme/constants";
import { mockAuth } from "../api/mock";
import { secureStore } from "../services/storage";
import type { User } from "../types";
import { httpClient } from "../api/client";

export const authDataSource = {
  /// Checks authentication state by pinging the backend with the session
  /// cookie. Returns a sentinel string on success (the JWT itself lives only
  /// in the HttpOnly cookie), or null when not authenticated.
  async checkAuth(): Promise<string | null> {
    if (MOCK_BACKEND) return mockAuth.checkAuth();
    if (!navigator.onLine) {
      // Offline: return a sentinel if we have cached user data, else null.
      return secureStore.getUserData() != null ? "authenticated" : null;
    }

    // Startup owns the unauthenticated result; avoid announcing expiry on a first visit.
    const res = await httpClient.get(`${BACKEND_URL}/api/ping`, true, false);
    if (res.status === 401 || res.status === 403) {
      // If we had cached user data the session expired (vs a first-time
      // visit). Notify the global handler so the snackbar appears.
      if (secureStore.getUserData() != null) {
        window.dispatchEvent(new CustomEvent("unauthorized"));
      }
      secureStore.deleteUserData();
      return null;
    }
    if (res.status !== 200) {
      throw new Error(`Auth check failed: ${res.status}`);
    }
    return "authenticated";

  },

  /// Initiates the server-side OAuth redirect. The browser navigates to the
  /// backend which handles the full Ueberauth Google OAuth flow and then
  /// redirects back to the SPA with the JWT stored in an HttpOnly cookie.
  /// This function does not return (the page navigates away).
  async signInWithGoogle(): Promise<string | null> {
    if (MOCK_BACKEND) return mockAuth.signInWithGoogle();
    window.location.href = `${BACKEND_URL}/auth/google/web`;
    // The page is navigating away; this line is never reached in real mode.
    return null;
  },

  /// Calls the backend logout endpoint, which drops the session and clears
  /// the x-auth-token cookie, then removes cached user data from localStorage.
  async logout(): Promise<void> {
    if (MOCK_BACKEND) return mockAuth.logout();
    const res = await httpClient.get(`${BACKEND_URL}/auth/logout`, true, false);
    if (res.status !== 200 && res.status !== 204 && res.status !== 401)
      throw new Error(`Logout failed: ${res.status}`);
    secureStore.deleteUserData();

  },

  /// Port of getCurrentUser — /api/user-info with offline cache fallback.
  /// The cookie is included automatically via credentials: "include".
  async getCurrentUser(): Promise<User> {
    if (MOCK_BACKEND) return mockAuth.getCurrentUser();

    if (!navigator.onLine) {
      const cachedUser = secureStore.getUserData();
      if (cachedUser != null) return cachedUser;
      throw new Error("No offline user data found");
    }

    const res = await httpClient.get(`${BACKEND_URL}/api/user-info`, true);
    if (res.status === 401) secureStore.deleteUserData();
    const resBody = JSON.parse(res.bodyText) as Record<string, unknown>;
    if (res.status !== 200) {
      const errorMsg =
        resBody != null && resBody["error"] != null
          ? String(resBody["error"])
          : `Failed to load user info (${res.status})`;
      throw new Error(errorMsg);
    }
    if (resBody == null || resBody["data"] == null) {
      throw new Error("No user found");
    }
    const data = resBody["data"] as import("../types").UserResponseDTO;
    const user: User = {
      id: data.id,
      name: data.name,
      googleId: data.google_id,
      email: data.email,
      avatar: data.avatar,
      isAdmin: data.is_admin,
    };
    secureStore.setUserData(user);
    return user;
  },
};

