/// Ports of lib/core/platform/google_authenticator_web.dart and
/// lib/features/auth/data/datasources/auth_remote_datasource.dart.
import { BACKEND_URL, GOOGLE_CLIENT_ID, MOCK_BACKEND } from "../theme/constants";
import { mockAuth } from "../api/mock";
import { secureStore } from "../services/storage";
import type { User } from "../types";

interface GisTokenResponse {
  access_token?: string;
  error?: string;
}

interface GisTokenClient {
  requestAccessToken: () => void;
}

interface GisGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GisTokenResponse) => void;
        error_callback?: () => void;
      }) => GisTokenClient;
      revoke: (accessToken: string) => void;
    };
  };
}

function gis(): GisGlobal | undefined {
  return (window as unknown as { google?: GisGlobal }).google;
}

let lastAccessToken: string | null = null;

/// Google Identity Services OAuth2 token client — same as the Flutter web app.
async function googleAccessToken(): Promise<string | null> {
  if (!gis()) {
    throw new Error(
      "Google Identity Services failed to load. Check the network and that " +
        "the GIS script tag is present in index.html.",
    );
  }
  if (GOOGLE_CLIENT_ID === "") {
    throw new Error("GOOGLE_CLIENT_ID was not provided at build time.");
  }
  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (token: string | null) => {
      if (!settled) {
        settled = true;
        lastAccessToken = token;
        resolve(token);
      }
    };
    const client = gis()!.accounts!.oauth2!.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "email profile",
      callback: (response) => {
        if (response.error != null) {
          finish(null);
          return;
        }
        finish(response.access_token ?? null);
      },
      // Fires when the popup is closed or blocked outright.
      error_callback: () => finish(null),
    });
    client.requestAccessToken();
  });
}

export const authDataSource = {
  async checkAuth(): Promise<string | null> {
    if (MOCK_BACKEND) return mockAuth.checkAuth();
    try {
      const token = secureStore.getToken();
      if (token == null) return null;

      if (!navigator.onLine) {
        if (jwtIsExpired(token)) {
          secureStore.deleteToken();
          return null;
        }
        return token;
      }

      // Token verification against the backend, exactly like the Flutter app.
      const authed = await fetch(`${BACKEND_URL}/api/ping`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (authed.status === 401 || authed.status === 403) {
        secureStore.deleteToken();
        return null;
      }
      if (authed.status !== 200) {
        throw new Error(`Token verification failed: ${authed.status}`);
      }
      return token;
    } catch (e) {
      throw new Error(String(e));
    }
  },

  async signInWithGoogle(): Promise<string | null> {
    if (MOCK_BACKEND) return mockAuth.signInWithGoogle();
    const accessToken = await googleAccessToken();
    if (accessToken == null) return null;

    const res = await fetch(`${BACKEND_URL}/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: accessToken }),
    });
    const responseBody = (await res.json()) as Record<string, unknown>;

    if (responseBody["success"] === true && responseBody["data"] != null) {
      const userData = responseBody["data"] as Record<string, unknown>;
      const jwt = userData["token"] as string;
      secureStore.setToken(jwt);
      try {
        secureStore.setUserData({
          id: userData["id"] as number,
          name: userData["name"] as string,
          enrollmentNumber:
            (userData["enrollment_number"] as number | null) ?? 0,
          googleId: userData["google_id"] as string,
          email: userData["email"] as string,
          avatar: "",
        });
      } catch {
        // Non-fatal: user-info endpoint will cache it on first load.
      }
      return jwt;
    }

    throw new Error(
      ((responseBody["error"] ?? "Authentication failed") as string),
    );
  },

  async logout(): Promise<void> {
    if (MOCK_BACKEND) return mockAuth.logout();
    try {
      if (lastAccessToken != null && gis()) {
        gis()!.accounts!.oauth2!.revoke(lastAccessToken);
        lastAccessToken = null;
      }
      secureStore.deleteToken();
      secureStore.deleteUserData();
    } catch (e) {
      throw new Error(String(e));
    }
  },

  /// Port of getCurrentUser — /api/user-info with offline cache fallback.
  async getCurrentUser(): Promise<User> {
    if (MOCK_BACKEND) return mockAuth.getCurrentUser();
    const token = secureStore.getToken();
    if (token == null) throw new Error("No token found");

    if (!navigator.onLine) {
      const cachedUser = secureStore.getUserData();
      if (cachedUser != null) return cachedUser;
      throw new Error("No offline user data found");
    }

    const res = await fetch(`${BACKEND_URL}/api/user-info`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const resBody = (await res.json()) as Record<string, unknown>;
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
    const data = resBody["data"] as Record<string, unknown>;
    const user: User = {
      id: data["id"] as number,
      name: data["name"] as string,
      enrollmentNumber: (data["enrollment_number"] as number | null) ?? 0,
      googleId: data["google_id"] as string,
      email: data["email"] as string,
      avatar: (data["avatar"] as string | null) ?? "",
    };
    secureStore.setUserData(user);
    return user;
  },
};

function jwtIsExpired(token: string): boolean {
  try {
    const part = token.split(".")[1];
    if (part == null) return true;
    const payload = JSON.parse(atob(part)) as { exp?: number };
    if (payload.exp == null) return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return false;
  }
}
