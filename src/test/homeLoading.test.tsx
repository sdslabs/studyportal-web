import "fake-indexeddb/auto";
import { StrictMode } from "react";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider, useAuth } from "../auth/AuthContext";
import { authDataSource } from "../auth/authDataSource";
import { remoteDataSource } from "../api/remoteDataSource";
import { StoreProvider, useStore } from "../store/store";
import type { Course, User } from "../types";

vi.mock("../theme/constants", async (original) => ({
  ...await original<typeof import("../theme/constants")>(),
  MOCK_BACKEND: false,
  BACKEND_URL: "http://localhost:4000",
}));

const profile: User = { id: "alice", name: "Alice", email: "alice@example.com", googleId: "alice", avatar: "", isAdmin: false };
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <StrictMode><AuthProvider><StoreProvider>{children}</StoreProvider></AuthProvider></StrictMode>
);

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  localStorage.clear();
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function mockData() {
  vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue(profile);
  vi.spyOn(remoteDataSource, "fetchPins").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchBookmarks").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchRecentFiles").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchDownloads").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchBranches").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchCampusElectives").mockResolvedValue([]);
}

describe("Home loading and authentication races", () => {
  it("shares StrictMode startup checks and preserves loaded Home data on revalidation", async () => {
    mockData();
    const startup = deferred<string | null>();
    const check = vi.spyOn(authDataSource, "checkAuth").mockReturnValue(startup.promise);
    const hook = renderHook(() => ({ auth: useAuth(), store: useStore() }), { wrapper });
    expect(check).toHaveBeenCalledTimes(1);
    await act(async () => { startup.resolve("authenticated"); });
    await act(() => Promise.all([hook.result.current.store.getPins(), hook.result.current.store.getBookmarks()]));
    const store = hook.result.current.store;
    await act(() => hook.result.current.auth.checkAuth());
    expect(check).toHaveBeenCalledTimes(2);
    expect(hook.result.current.store.getPins).toBe(store.getPins);
    expect(hook.result.current.store.pins.status).toBe("loaded");
    expect(hook.result.current.store.bookmarks.status).toBe("loaded");
  });

  it("does not restore authentication when a startup check resolves after logout", async () => {
    const startup = deferred<string | null>();
    vi.spyOn(authDataSource, "checkAuth").mockReturnValue(startup.promise);
    vi.spyOn(authDataSource, "logout").mockResolvedValue();
    const hook = renderHook(useAuth, { wrapper: ({ children }) => <StrictMode><AuthProvider>{children}</AuthProvider></StrictMode> });
    await act(() => hook.result.current.logout());
    await act(async () => { startup.resolve("authenticated"); });
    expect(hook.result.current.state).toEqual({ kind: "loggedOut", triggeredByUser: true });
  });

  it("shows a retryable startup error and loads Home after retrying", async () => {
    mockData();
    vi.spyOn(authDataSource, "checkAuth")
      .mockRejectedValueOnce(new Error("Request timed out. Please try again."))
      .mockResolvedValue("authenticated");
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("alert");
    expect(screen.getByText(/Request timed out/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Retry$/ }));
    await screen.findByRole("button", {name: "Explore courses"});
    expect(authDataSource.checkAuth).toHaveBeenCalledTimes(2);
  });

  it("shows ready sections while profile is pending and allows retrying just a failed section", async () => {
    mockData();
    vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("authenticated");
    const pendingProfile = deferred<User>();
    vi.mocked(authDataSource.getCurrentUser).mockReturnValue(pendingProfile.promise);
    vi.mocked(remoteDataSource.fetchBookmarks).mockRejectedValueOnce(new Error("Temporary bookmark failure"));
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("button", {name: "Explore courses"});
    expect(await screen.findByText(/Temporary bookmark failure/)).toBeInTheDocument();
    const pinRequests = vi.mocked(remoteDataSource.fetchPins).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Retry bookmarks" }));
    await screen.findByText("No Bookmarks Yet");
    expect(remoteDataSource.fetchPins).toHaveBeenCalledTimes(pinRequests);
    expect(remoteDataSource.fetchBookmarks).toHaveBeenCalledTimes(2);
    await act(async () => { pendingProfile.resolve(profile); });
    await screen.findByText("No Recent Files");
    expect(authDataSource.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("shares pending reads and ignores a read superseded by a mutation refresh", async () => {
    mockData();
    vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("authenticated");
    vi.spyOn(remoteDataSource, "addPin").mockResolvedValue();
    const old = deferred<Course[]>();
    const fresh: Course[] = [{ id: "course", courseCode: "CS-101", courseName: "New pin", semester: 1 }];
    vi.mocked(remoteDataSource.fetchPins).mockReturnValueOnce(old.promise).mockResolvedValue(fresh);
    const hook = renderHook(() => ({ auth: useAuth(), store: useStore() }), { wrapper });
    await waitFor(() => expect(hook.result.current.auth.state.kind).toBe("loggedIn"));
    let reads!: Promise<void[]>;
    act(() => { reads = Promise.all([hook.result.current.store.getPins(), hook.result.current.store.getPins()]); });
    expect(remoteDataSource.fetchPins).toHaveBeenCalledTimes(1);
    await act(() => hook.result.current.store.togglePin("course", true));
    await act(async () => { old.resolve([]); await reads; });
    expect(hook.result.current.store.pins).toEqual({ status: "loaded", data: fresh });
  });
});

describe("bounded auth transport", () => {
  function stalledFetch(bodyOnly = false) {
    vi.stubGlobal("fetch", vi.fn((_url, options: RequestInit) => {
      const pending = new Promise<never>((_resolve, reject) => {
        options.signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
      return bodyOnly ? Promise.resolve({ status: 200, text: () => pending }) : pending;
    }));
  }

  it.each(["ping", "profile", "body"])("times out a stalled %s within 15 seconds", async (kind) => {
    vi.useFakeTimers();
    stalledFetch(kind === "body");
    const request = kind === "ping" ? authDataSource.checkAuth() : authDataSource.getCurrentUser();
    const assertion = expect(request).rejects.toThrow("Request timed out");
    await vi.advanceTimersByTimeAsync(15_000);
    await assertion;
    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({ credentials: "include" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("redirects a mounted authenticated app on a profile 401", async () => {
    mockData();
    vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("authenticated");
    const hook = renderHook(useAuth, { wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider> });
    await waitFor(() => expect(hook.result.current.state.kind).toBe("loggedIn"));
    // Use the real profile transport, including its shared 401 notification.
    vi.mocked(authDataSource.getCurrentUser).mockRestore();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 401, text: async () => '{"error":"Authentication required"}' }));
    await act(async () => { await expect(authDataSource.getCurrentUser()).rejects.toThrow("Authentication required"); });
    expect(hook.result.current.state.kind).toBe("loggedOut");
  });

  it("finishes a first-visit 401 without leaving the startup loader active", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 401, text: async () => '{"error":"Authentication required"}' }));
    const hook = renderHook(useAuth, { wrapper: ({ children }) => <StrictMode><AuthProvider>{children}</AuthProvider></StrictMode> });
    await waitFor(() => expect(hook.result.current.state.kind).toBe("loggedOut"));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
