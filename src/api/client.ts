/// Port of lib/core/services/authenticated_http_client_service.dart
import { secureStore } from "../services/storage";

export class ServerException extends Error {}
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
): Promise<SPResponse> {
  const headers: Record<string, string> = {};
  if (body != null) headers["Content-Type"] = "application/json";
  if (authenticated) {
    const token = secureStore.getToken();
    if (token != null) headers["Authorization"] = `Bearer ${token}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    return { status: res.status, bodyText: await res.text() };
  } finally {
    clearTimeout(timer);
  }
}

/** Unauthenticated raw request used by auth flows (no bearer injection). */
export function rawRequest(
  method: string,
  url: string,
  body?: string,
): Promise<SPResponse> {
  return request(method, url, body, false);
}

export const httpClient = {
  get: (url: string, authenticated = false) =>
    request("GET", url, undefined, authenticated),
  post: (url: string, body?: string, authenticated = false) =>
    request("POST", url, body, authenticated),
  patch: (url: string, body?: string, authenticated = false) =>
    request("PATCH", url, body, authenticated),
  delete: (url: string, authenticated = false) =>
    request("DELETE", url, undefined, authenticated),
};
