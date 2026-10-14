/// Browser stand-ins for SharedPrefsService (flutter_secure_storage) and the
/// SharedPreferencesAsync lists (recent files / downloads / downloaded names).
import { fileFromJson, fileToJson, type SPFile, type User } from "../types";

const USER_KEY = "cached_user_data";
const RECENT_KEY = "recentFiles";
const DOWNLOADS_KEY = "downloads";
/** Names this browser has downloaded at least once (web_downloaded_file_names). */
const DOWNLOADED_NAMES_KEY = "web_downloaded_file_names";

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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readList(key: string): SPFile[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw) as string[];
    const parsed: SPFile[] = [];
    let hadInvalid = false;

    for (const item of arr) {
      try {
        const file = fileFromJson(JSON.parse(item));
        if (file && typeof file.id === "string" && UUID_REGEX.test(file.id)) {
          parsed.push(file);
        } else {
          hadInvalid = true;
        }
      } catch {
        hadInvalid = true;
      }
    }

    if (hadInvalid) {
      writeList(key, parsed);
    }
    return parsed;
  } catch {
    return [];
  }
}

function writeList(key: string, files: SPFile[]): void {
  localStorage.setItem(
    key,
    JSON.stringify(files.map((f) => JSON.stringify(fileToJson(f)))),
  );
}

export const prefs = {
  getRecentFiles(): SPFile[] {
    return readList(RECENT_KEY);
  },
  setRecentFiles(files: SPFile[]): void {
    writeList(RECENT_KEY, files);
  },
  getDownloads(): SPFile[] {
    return readList(DOWNLOADS_KEY);
  },
  setDownloads(files: SPFile[]): void {
    writeList(DOWNLOADS_KEY, files);
  },
};

export const downloadedNames = {
  async all(): Promise<Set<string>> {
    const raw = localStorage.getItem(DOWNLOADED_NAMES_KEY);
    if (!raw) return new Set();
    try {
      return new Set(JSON.parse(raw) as string[]);
    } catch {
      return new Set();
    }
  },
  async remember(fileName: string): Promise<void> {
    const names = await this.all();
    names.add(fileName);
    localStorage.setItem(
      DOWNLOADED_NAMES_KEY,
      JSON.stringify(Array.from(names)),
    );
  },
};
