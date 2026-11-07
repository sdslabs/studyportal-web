import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import * as idb from "idb";
import { StrictMode } from "react";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLoadable, StoreProvider, useStore, getIsDownloading } from "../store/store";
import { AuthProvider } from "../auth/AuthContext";
import { authDataSource } from "../auth/authDataSource";
import { remoteDataSource, localFileStore } from "../api/remoteDataSource";
import { fileHistory, HISTORY_TIMEOUT_MS } from "../services/fileHistory";
import { TRANSFER_TIMEOUT_MS, TRANSFER_IDLE_TIMEOUT_MS, withDeadline } from "../services/deadline";
import { httpClient } from "../api/client";
import App from "../App";
import type { SPFile } from "../types";

vi.mock("../theme/constants", async original => ({
  ...await original<typeof import("../theme/constants")>(),
  MOCK_BACKEND: false, BACKEND_URL: "http://localhost:4000",
}));
vi.mock("idb", async original => {
  const actual = await original<typeof import("idb")>();
  return { ...actual, openDB: vi.fn(actual.openDB) };
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const file: SPFile = { id: "file", name: "notes.pdf", courseCode: "CS-101", s3Url: "https://storage.invalid/file", status: "approved", description: "Notes", type: "notes", requestId: null, bytes: new Uint8Array([1, 2]) };
const profile = { id: "alice", name: "Alice", email: "alice@example.com", googleId: "alice", avatar: "", isAdmin: false };
function mockData() {
  vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("authenticated");
  vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue(profile);
  vi.spyOn(remoteDataSource, "fetchPins").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchBookmarks").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchBranches").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchCampusElectives").mockResolvedValue([]);
  vi.spyOn(remoteDataSource, "fetchRequests").mockResolvedValue([]);
}
beforeEach(async () => {
  window.history.replaceState(null, "", "/"); vi.stubGlobal("indexedDB", new IDBFactory());
  const actual = await vi.importActual<typeof import("idb")>("idb");
  vi.mocked(idb.openDB).mockImplementation(actual.openDB);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("page request identity", () => {
  it("deduplicates StrictMode and concurrent reads, then rejects stale results across route changes", async () => {
    const old = deferred<string>();
    const fetcher = vi.fn((key: string, _signal: AbortSignal) => key === "old" ? old.promise : Promise.resolve(key));
    const hook = renderHook(({ key }) => useLoadable(signal => fetcher(key, signal), key), {
      initialProps: { key: "old" }, wrapper: ({ children }) => <StrictMode>{children}</StrictMode>,
    });
    act(() => { void hook.result.current.reload(); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const oldSignal = fetcher.mock.calls[0][1];
    hook.rerender({ key: "new" });
    await waitFor(() => expect(hook.result.current.state).toEqual({ status: "loaded", data: "new" }));
    expect(oldSignal.aborted).toBe(true);
    await act(async () => { old.resolve("obsolete files"); });
    expect(hook.result.current.state).toEqual({ status: "loaded", data: "new" });
  });

  it("does not publish a previous route's failure and aborts on unmount", async () => {
    const old = deferred<string>();
    const fetcher = vi.fn((_signal: AbortSignal) => old.promise);
    const hook = renderHook(() => useLoadable(fetcher));
    hook.unmount();
    await act(async () => { await Promise.resolve(); old.reject(new Error("obsolete failure")); });
    expect(fetcher.mock.calls[0][0].aborted).toBe(true);
  });

  it("forwards cancellation through the HTTP client without announcing a timeout or logout", async () => {
    const cancel = new AbortController(), unauthorized = vi.fn();
    window.addEventListener("unauthorized", unauthorized);
    vi.stubGlobal("fetch", vi.fn((_url, options: RequestInit) => new Promise((_resolve, reject) => {
      options.signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    })));
    const pending = httpClient.get("http://localhost:4000/api/courses", true, true, cancel.signal);
    const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    cancel.abort(); await assertion;
    expect(unauthorized).not.toHaveBeenCalled();
    window.removeEventListener("unauthorized", unauthorized);
  });
});

describe("direct history routes", () => {
  it.each(["/recent", "/downloaded"])("renders %s while bookmark loading is still pending", async path => {
    mockData();
    vi.spyOn(remoteDataSource, "fetchRecentFiles").mockResolvedValue([]);
    vi.spyOn(remoteDataSource, "fetchDownloads").mockResolvedValue([]);
    const bookmarks = deferred<SPFile[]>();
    vi.mocked(remoteDataSource.fetchBookmarks).mockReturnValue(bookmarks.promise);
    window.history.replaceState(null, "", path);
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("heading", { name: path === "/recent" ? "Recent files" : "Downloaded files" });
    await waitFor(() => expect(remoteDataSource.fetchBookmarks).toHaveBeenCalledTimes(1));
    await act(async () => { bookmarks.reject(new Error("Temporary bookmark failure")); });
    fireEvent.click(await screen.findByRole("button", { name: "Retry bookmarks" }));
    await act(async () => {});
    expect(remoteDataSource.fetchBookmarks).toHaveBeenCalledTimes(2);
  });
});

describe("form and search recovery", () => {
  const branches = [
    { id: "alpha", name: "Computer Science", department: "CS" },
    { id: "beta", name: "Mathematics", department: "MA" },
  ];
  const cs = { id: "cs", courseCode: "CS-101", courseName: "Algorithms", semester: 1 };
  const ma = { id: "ma", courseCode: "MA-101", courseName: "Calculus", semester: 1 };

  it.each(["/upload", "/request"])("keeps the latest department's courses on %s", async path => {
    mockData();
    vi.mocked(remoteDataSource.fetchBranches).mockResolvedValue(branches);
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue([]);
    const old = deferred<typeof cs[]>();
    const courses = vi.spyOn(remoteDataSource, "fetchCourses").mockImplementation(id => id === "alpha" ? old.promise : Promise.resolve([ma]));
    window.history.replaceState(null, "", path);
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("option", { name: "Computer Science" });
    const select = screen.getAllByRole("combobox").find(el => el.textContent?.includes("Computer Science"))!;
    fireEvent.change(select, { target: { value: "0" } });
    fireEvent.change(select, { target: { value: "1" } });
    await screen.findByRole("option", { name: /MA-101/ });
    await act(async () => { old.resolve([cs]); });
    expect(screen.queryByRole("option", { name: /CS-101/ })).not.toBeInTheDocument();
    expect(courses.mock.calls.find(call => call[0] === "alpha")?.[2]?.aborted).toBe(true);
  });

  it("shows a search error and retries successfully instead of leaving the catalogue loading", async () => {
    mockData();
    vi.mocked(remoteDataSource.fetchBranches).mockResolvedValue(branches);
    vi.spyOn(remoteDataSource, "fetchCourses").mockRejectedValueOnce(new Error("Catalogue unavailable")).mockResolvedValue([cs]);
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("button", {name: "StudyPortal home"});
    fireEvent.change(screen.getAllByRole("textbox", { name: "Search StudyPortal" })[0], { target: { value: "CS" } });
    await screen.findByText(/Catalogue unavailable/);
    fireEvent.click(screen.getByRole("button", { name: "Retry search" }));
    await screen.findByRole("option", { name: /CS-101.*Algorithms/ });
    expect(screen.queryByRole("button", { name: "Retry search" })).not.toBeInTheDocument();
  });

  it("limits concurrent catalogue requests while still loading every branch", async () => {
    mockData();
    vi.mocked(remoteDataSource.fetchBranches).mockResolvedValue(Array.from({ length: 9 }, (_, i) => ({ id: String(i), name: String(i), department: "CS" })));
    let active = 0, peak = 0;
    const courses = vi.spyOn(remoteDataSource, "fetchCourses").mockImplementation(async () => {
      active++; peak = Math.max(peak, active);
      await new Promise(resolve => setTimeout(resolve, 5));
      active--; return [cs];
    });
    render(<StrictMode><App /></StrictMode>);
    await screen.findByRole("button", {name: "StudyPortal home"});
    fireEvent.change(screen.getAllByRole("textbox", { name: "Search StudyPortal" })[0], { target: { value: "CS" } });
    await screen.findByRole("option", { name: /CS-101.*Algorithms/ });
    expect(courses).toHaveBeenCalledTimes(9);
    expect(peak).toBeLessThanOrEqual(4);
  });
});

describe("history storage recovery", () => {
  it("closes connections on version changes so another tab can delete the database", async () => {
    await fileHistory.list("alice", "recents");
    const deleted = indexedDB.deleteDatabase("studyportal-file-history");
    await new Promise((resolve, reject) => { deleted.onsuccess = resolve; deleted.onerror = reject; });
    expect(await fileHistory.list("alice", "recents")).toEqual([]);
  });

  it("bounds an open queued behind another tab and recovers after that tab releases it", async () => {
    await fileHistory.add("alice", "recents", file);
    const held = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("studyportal-file-history", 1);
      request.onsuccess = () => resolve(request.result); request.onerror = reject;
    });
    const deletion = indexedDB.deleteDatabase("studyportal-file-history");
    await new Promise(resolve => { deletion.onblocked = resolve; });
    vi.useFakeTimers();
    const read = fileHistory.list("alice", "recents");
    const assertion = expect(read).rejects.toThrow(/history timed out/);
    await vi.advanceTimersByTimeAsync(HISTORY_TIMEOUT_MS);
    await assertion;
    const deleted = new Promise(resolve => { deletion.onsuccess = resolve; });
    held.close();
    await vi.runAllTimersAsync();
    await deleted;
    vi.useRealTimers();
    expect(await fileHistory.list("alice", "recents")).toEqual([]);
  });

  it("times out a stalled open, skips late writes and closes the late connection", async () => {
    const db = await idb.openDB("late-history-open", 1);
    const close = vi.spyOn(db, "close");
    const transaction = vi.spyOn(db, "transaction");
    const opening = deferred<typeof db>();
    vi.mocked(idb.openDB).mockReturnValue(opening.promise);
    vi.useFakeTimers();
    const promise = fileHistory.add("alice", "recents", file);
    const assertion = expect(promise).rejects.toThrow(/history timed out/);
    await vi.advanceTimersByTimeAsync(HISTORY_TIMEOUT_MS);
    await assertion;
    opening.resolve(db);
    await Promise.resolve(); await Promise.resolve();
    expect(transaction).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });
});

describe("bounded file transfers", () => {
  it.each(["download", "open", "store"])("allows a slow progressing %s beyond two minutes", async kind => {
    let store: ReturnType<typeof renderHook<ReturnType<typeof useStore>, unknown>> | undefined;
    if (kind === "store") {
      mockData();
      vi.spyOn(remoteDataSource, "fetchRecentFiles").mockResolvedValue([]);
      vi.spyOn(remoteDataSource, "fetchDownloads").mockResolvedValue([]);
      vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(file.s3Url);
      vi.spyOn(fileHistory, "add").mockResolvedValue();
      store = renderHook(useStore, { wrapper: ({ children }) => <AuthProvider><StoreProvider>{children}</StoreProvider></AuthProvider> });
      await waitFor(() => expect(store!.result.current.user.status).toBe("loaded"));
    }
    vi.useFakeTimers();
    let reads = 0;
    const reader = { read: vi.fn(async () => {
      if (++reads > 3) return { done: true, value: undefined };
      await new Promise(resolve => setTimeout(resolve, 90_000));
      return { done: false, value: new Uint8Array([1, 2]) };
    }) };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true, headers: new Headers(), body: { getReader: () => reader },
    }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:slow-transfer");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const viewer = { document: { title: "", body: { innerHTML: "" } }, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(viewer as unknown as Window);
    const pending = kind === "store" ? store!.result.current.downloadWithProgress(file, vi.fn())
      : kind === "open" ? localFileStore.open({ fileName: file.name, resolveRemoteUrl: async () => file.s3Url })
      : localFileStore.download({ url: file.s3Url, fileName: file.name, onProgress: vi.fn() });
    await act(async () => { await vi.advanceTimersByTimeAsync(270_000); });
    expect(await pending).toEqual(kind === "store" ? { ok: true } : kind === "open" ? true : undefined);
    expect(createUrl).toHaveBeenCalledTimes(1);
    if (kind === "open") {
      expect(viewer.location.href).toBe("blob:slow-transfer");
      expect(viewer.close).not.toHaveBeenCalled();
    } else expect(click).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("allows a slow upload beyond two minutes without requiring unavailable fetch upload progress", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 300_000));
      return { ok: true };
    }));
    const pending = remoteDataSource.uploadFileToS3Bucket(file);
    const assertion = expect(pending).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(300_000);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("times out a download that stalls after making progress", async () => {
    vi.useFakeTimers();
    const reader = { read: vi.fn()
      .mockImplementationOnce(async () => {
        await new Promise(resolve => setTimeout(resolve, 90_000));
        return { done: false, value: new Uint8Array([1]) };
      })
      .mockReturnValue(new Promise(() => {})) };
    const fetch = vi.fn().mockResolvedValue({ ok: true, headers: new Headers(), body: { getReader: () => reader } });
    vi.stubGlobal("fetch", fetch);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const pending = localFileStore.download({ url: file.s3Url, fileName: file.name, onProgress: vi.fn() });
    let rejected = false;
    void pending.catch(() => { rejected = true; });
    const assertion = expect(pending).rejects.toThrow(/Transfer timed out/);
    await vi.advanceTimersByTimeAsync(90_000 + TRANSFER_IDLE_TIMEOUT_MS - 1);
    expect(rejected).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await assertion;
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    expect(click).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps an overall limit even when progress continues", async () => {
    vi.useFakeTimers();
    const pending = withDeadline((signal, reportProgress) => new Promise(() => {
      const interval = setInterval(reportProgress, 60_000);
      signal.addEventListener("abort", () => clearInterval(interval), { once: true });
    }), { idleTimeoutMs: TRANSFER_IDLE_TIMEOUT_MS });
    const assertion = expect(pending).rejects.toThrow(/Transfer timed out/);
    await vi.advanceTimersByTimeAsync(TRANSFER_TIMEOUT_MS);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["upload", "download", "stream", "open"])("times out a stalled %s without a native-download fallback", async kind => {
    vi.useFakeTimers();
    const hanging = new Promise<never>(() => {});
    const reader = { read: () => hanging };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => kind === "stream"
      ? Promise.resolve({ ok: true, headers: new Headers(), body: { getReader: () => reader } })
      : hanging));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const viewer = { document: { title: "", body: { innerHTML: "" } }, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(viewer as unknown as Window);
    const pending = kind === "upload" ? remoteDataSource.uploadFileToS3Bucket(file)
      : kind === "open" ? localFileStore.open({ fileName: file.name, resolveRemoteUrl: async () => file.s3Url })
      : localFileStore.download({ url: file.s3Url, fileName: file.name, onProgress: vi.fn() });
    const assertion = expect(pending).rejects.toThrow(/Transfer timed out/);
    await vi.advanceTimersByTimeAsync(TRANSFER_TIMEOUT_MS);
    await assertion;
    expect(click).not.toHaveBeenCalled();
    if (kind === "open") expect(viewer.close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancels a download immediately, releases its lock and does not record late completion", async () => {
    mockData();
    const transfer = deferred<void>();
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(file.s3Url);
    vi.spyOn(remoteDataSource, "downloadFile").mockReturnValue(transfer.promise);
    vi.spyOn(fileHistory, "add");
    const hook = renderHook(useStore, { wrapper: ({ children }) => <AuthProvider><StoreProvider>{children}</StoreProvider></AuthProvider> });
    await waitFor(() => expect(hook.result.current.user.status).toBe("loaded"));
    let pending!: Promise<unknown>;
    act(() => { pending = hook.result.current.downloadWithProgress(file, vi.fn()); });
    await waitFor(() => expect(remoteDataSource.downloadFile).toHaveBeenCalled());
    await act(async () => { hook.result.current.cancelDownload(); await pending; });
    expect(getIsDownloading()).toBe(false);
    await act(async () => { transfer.resolve(); });
    expect(fileHistory.add).not.toHaveBeenCalled();
    expect(await pending).toMatchObject({ ok: false, message: expect.stringMatching(/cancelled/) });
  });
});
