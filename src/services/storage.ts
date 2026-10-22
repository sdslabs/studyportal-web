/// Browser cache for the authenticated user profile.
import type { User } from "../types";

const USER_KEY = "cached_user_data";
function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * Mirrors flutter_secure_storage — but for the web the JWT is stored in an
 * HttpOnly cookie set by the backend, so it is never accessible here.
 * Only non-sensitive user profile data is cached in localStorage.
 */
export const secureStore = {
  setUserData(user: User): void {
    writeJson(USER_KEY, user);
  },
  getUserData(): User | null {
    return readJson<User>(USER_KEY);
  },
  deleteUserData(): void {
    localStorage.removeItem(USER_KEY);
  },
};
