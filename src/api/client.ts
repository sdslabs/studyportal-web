/// Port of lib/core/services/authenticated_http_client_service.dart
///
/// Authentication is now entirely cookie-based (HttpOnly JWT set by the
/// backend after the server-side OAuth redirect). The browser attaches the
/// cookie automatically on every request to the backend when
/// `credentials: "include"` is set. No Authorization header is needed.

export class ServerException extends Error {
  status?: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status?: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ServerException";
    this.status = status;
    this.errors = errors;
  }
}
export class StorageException extends Error {}

export interface SPResponse {
  status: number;
  bodyText: string;
}

async function request(
  method: string,
  url: string,
  body?: string,
  authenticated = false,
  notifyUnauthorized = true,
  signal?: AbortSignal,
): Promise<SPResponse> {
  const headers: Record<string, string> = {};
  if (body != null) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15_000);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
      // Include cookies on authenticated requests so the backend can read the
      // HttpOnly JWT cookie. "same-origin" is sufficient for unauthenticated
      // calls (e.g. the sign-in redirect itself).
      credentials: authenticated ? "include" : "same-origin",
    });
    // Any 401 on an authenticated call means the session is gone.
    // Dispatch a global event so AuthContext can reset to loggedOut immediately
    // rather than leaving the user on a broken logged-in screen.
    if (authenticated && notifyUnauthorized && !controller.signal.aborted && res.status === 401) {
      window.dispatchEvent(new CustomEvent("unauthorized"));
    }
    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent("ratelimit"));
    }
    return { status: res.status, bodyText: await res.text() };
  } catch (e) {
    if (timedOut)
      throw new ServerException("Request timed out. Please try again.");
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

/** Unauthenticated raw request used by auth flows (no cookie injection). */
export function rawRequest(
  method: string,
  url: string,
  body?: string,
): Promise<SPResponse> {
  return request(method, url, body, false);
}

export const httpClient = {
  get: (url: string, authenticated = false, notifyUnauthorized = true, signal?: AbortSignal) =>
    request("GET", url, undefined, authenticated, notifyUnauthorized, signal),
  post: (url: string, body?: string, authenticated = false, signal?: AbortSignal) =>
    request("POST", url, body, authenticated, true, signal),
  patch: (url: string, body?: string, authenticated = false, signal?: AbortSignal) =>
    request("PATCH", url, body, authenticated, true, signal),
  delete: (url: string, authenticated = false, signal?: AbortSignal) =>
    request("DELETE", url, undefined, authenticated, true, signal),
};

