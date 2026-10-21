import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { useEffect, type ReactNode } from "react";
import type { AuthState } from "../auth/AuthContext";
import { authDataSource } from "../auth/authDataSource";
import { remoteDataSource } from "../api/remoteDataSource";
import { fileHistory } from "../services/fileHistory";
import { StoreProvider, useStore } from "../store/store";
import type { SPFile, User } from "../types";

const auth = vi.hoisted(() => ({ state: { kind: "initial" } as AuthState }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => auth }));

const profile = (id: string): User => ({
  id, name: id, googleId: id, email: `${id}@example.com`, avatar: "", isAdmin: false,
});
const file = (id: number): SPFile => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  name: `File ${id}`, courseCode: "CS-101", s3Url: "https://example.com/file.pdf",
  status: "approved", description: "Notes", type: "notes", requestId: null,
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}
const wrapper = ({ children }: { children: ReactNode }) => <StoreProvider>{children}</StoreProvider>;
let account: string;

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  auth.state = { kind: "loggedIn", token: "authenticated" };
  account = "alice";
  vi.spyOn(authDataSource, "getCurrentUser").mockImplementation(async () => profile(account));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function ready(result: { current: ReturnType<typeof useStore> }) {
  await waitFor(() => {
    expect(result.current.recentFiles.status).toBe("loaded");
    expect(result.current.downloads.status).toBe("loaded");
  });
}

describe("IndexedDB file metadata", () => {
  it("persists metadata across connections, ignores legacy localStorage and omits file bytes", async () => {
    localStorage.setItem("recentFiles", "legacy data");
    localStorage.setItem("downloads", "legacy data");
    try {
      expect(await fileHistory.list("alice", "recents")).toEqual([]);
      await fileHistory.add("alice", "recents", { ...file(1), bytes: new Uint8Array([1, 2]) });
      const saved = await fileHistory.list("alice", "recents");
      expect(saved[0]).toMatchObject(file(1));
      expect(saved[0].bytes).toBeUndefined();
      expect(await fileHistory.list("alice", "downloads")).toEqual([]);
    } finally { localStorage.clear(); }
  });

  it("deduplicates recents, moves reopened files first, caps at ten and removes by ID", async () => {
    for (let i = 1; i <= 12; i++) await fileHistory.add("alice", "recents", file(i));
    await fileHistory.add("alice", "recents", { ...file(6), name: "Updated" });
    const saved = await fileHistory.list("alice", "recents");
    expect(saved.map((f) => f.id)).toEqual([6, 12, 11, 10, 9, 8, 7, 5, 4, 3].map((i) => file(i).id));
    expect(saved[0].name).toBe("Updated");
    await fileHistory.remove("alice", "recents", file(6).id);
    expect(await fileHistory.list("alice", "recents")).toHaveLength(9);
  });

  it("keeps downloads unlimited, deduplicated and newest-first under concurrent writes", async () => {
    await Promise.all(Array.from({ length: 15 }, (_, i) => fileHistory.add("alice", "downloads", file(i))));
    await fileHistory.add("alice", "downloads", file(4));
    const saved = await fileHistory.list("alice", "downloads");
    expect(saved.map((f) => f.id)).toEqual([4, ...Array.from({ length: 15 }, (_, i) => 14 - i).filter((i) => i !== 4)].map((i) => file(i).id));
  });

  it("isolates both histories and mutations by user ID", async () => {
    for (const kind of ["recents", "downloads"] as const) {
      await fileHistory.add("alice", kind, file(1));
      expect(await fileHistory.list("bob", kind)).toEqual([]);
      await fileHistory.add("bob", kind, file(2));
      await fileHistory.remove("bob", kind, file(1).id);
      expect((await fileHistory.list("alice", kind))[0].id).toBe(file(1).id);
      expect((await fileHistory.list("bob", kind))[0].id).toBe(file(2).id);
    }
  });
});

describe("Store history sessions", () => {
  it("allows child mount effects to fetch account data when authentication completes", async () => {
    auth.state = { kind: "initial" };
    const pins = vi.spyOn(remoteDataSource, "fetchPins").mockResolvedValue([]);
    const bookmarks = vi.spyOn(remoteDataSource, "fetchBookmarks").mockResolvedValue([]);
    const hook = renderHook(() => {
      const store = useStore();
      useEffect(() => {
        if (auth.state.kind === "loggedIn") {
          void store.getPins();
          void store.getBookmarks();
        }
      }, [store.getPins, store.getBookmarks]);
      return store;
    }, { wrapper });
    auth.state = { kind: "loggedIn", token: "authenticated" };
    hook.rerender();
    await ready(hook.result);
    expect(pins).toHaveBeenCalledOnce();
    expect(bookmarks).toHaveBeenCalledOnce();
    expect(hook.result.current.pins).toEqual({ status: "loaded", data: [] });
    expect(hook.result.current.bookmarks).toEqual({ status: "loaded", data: [] });
  });

  it("reloads persisted data on remount, clears on logout and restores it on login", async () => {
    let hook = renderHook(useStore, { wrapper });
    await ready(hook.result);
    await act(() => hook.result.current.setRecent(file(1)));
    await fileHistory.add("alice", "downloads", file(2));
    hook.unmount();
    hook = renderHook(useStore, { wrapper });
    await ready(hook.result);
    expect(hook.result.current.recentFiles).toMatchObject({ data: [{ id: file(1).id }] });
    expect(hook.result.current.downloads).toMatchObject({ data: [{ id: file(2).id }] });
    auth.state = { kind: "loading" }; // logout starts before the network finishes
    hook.rerender();
    expect(hook.result.current.recentFiles).toEqual({ status: "initial" });
    expect(hook.result.current.downloads).toEqual({ status: "initial" });
    auth.state = { kind: "loggedIn", token: "authenticated" };
    hook.rerender();
    await ready(hook.result);
    expect(hook.result.current.recentFiles).toMatchObject({ data: [{ id: file(1).id }] });
    expect(hook.result.current.downloads).toMatchObject({ data: [{ id: file(2).id }] });
  });

  it("ignores delayed reads and old component callbacks after a direct account switch", async () => {
    const hook = renderHook(useStore, { wrapper });
    await ready(hook.result);
    const oldStore = hook.result.current;
    const delayedRecent = deferred<SPFile[]>();
    const delayedDownloads = deferred<SPFile[]>();
    vi.spyOn(remoteDataSource, "fetchRecentFiles").mockReturnValueOnce(delayedRecent.promise);
    vi.spyOn(remoteDataSource, "fetchDownloads").mockReturnValueOnce(delayedDownloads.promise);
    let reads!: Promise<void[]>;
    act(() => { reads = Promise.all([oldStore.getRecentFiles(), oldStore.getDownloads()]); });
    // Let the resolved identity reach the mocked storage reads.
    await act(async () => { await Promise.resolve(); });
    account = "bob";
    auth.state = { kind: "loggedIn", token: "authenticated" };
    hook.rerender();
    await ready(hook.result);
    await act(async () => {
      delayedRecent.resolve([file(1)]);
      delayedDownloads.resolve([file(1)]);
      await reads;
      await oldStore.setRecent(file(2));
      await oldStore.removeRecent(file(1));
    });
    expect(hook.result.current.recentFiles).toEqual({ status: "loaded", data: [] });
    expect(hook.result.current.downloads).toEqual({ status: "loaded", data: [] });
    expect(await fileHistory.list("bob", "recents")).toEqual([]);
    expect(await fileHistory.list("alice", "recents")).toEqual([]);
  });

  it("does not persist a delayed open when the previous identity request resolves after switching", async () => {
    const pending = deferred<User>();
    vi.mocked(authDataSource.getCurrentUser).mockReturnValueOnce(pending.promise);
    const hook = renderHook(useStore, { wrapper });
    let write!: Promise<void>;
    act(() => { write = hook.result.current.setRecent(file(1)); });
    account = "bob";
    auth.state = { kind: "loggedIn", token: "authenticated" };
    hook.rerender();
    await ready(hook.result);
    await act(async () => { pending.resolve(profile("alice")); await write; });
    expect(hook.result.current.user).toMatchObject({ data: { id: "bob" } });
    expect(await fileHistory.list("bob", "recents")).toEqual([]);
    expect(await fileHistory.list("alice", "recents")).toEqual([]);
  });

  it("does not record an old download in either account after switching", async () => {
    const transfer = deferred<void>();
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue("https://example.com/file.pdf");
    const download = vi.spyOn(remoteDataSource, "downloadFile").mockReturnValue(transfer.promise);
    const hook = renderHook(useStore, { wrapper });
    await ready(hook.result);
    let pending!: ReturnType<typeof hook.result.current.downloadWithProgress>;
    act(() => { pending = hook.result.current.downloadWithProgress(file(1), vi.fn()); });
    await waitFor(() => expect(download).toHaveBeenCalled());
    account = "bob";
    auth.state = { kind: "loggedIn", token: "authenticated" };
    hook.rerender();
    await ready(hook.result);
    await act(async () => { transfer.resolve(); expect((await pending).ok).toBe(false); });
    expect(await fileHistory.list("alice", "downloads")).toEqual([]);
    expect(await fileHistory.list("bob", "downloads")).toEqual([]);
  });

  it("records successful downloads and tolerates failed writes and unavailable IndexedDB", async () => {
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue("https://example.com/file.pdf");
    vi.spyOn(remoteDataSource, "downloadFile").mockResolvedValue();
    const hook = renderHook(useStore, { wrapper });
    await ready(hook.result);
    await act(async () => {
      expect(await hook.result.current.downloadWithProgress(file(1), vi.fn())).toEqual({ ok: true });
    });
    expect(hook.result.current.downloads).toMatchObject({ data: [{ id: file(1).id }] });
    vi.spyOn(fileHistory, "add").mockRejectedValue(new Error("Quota exceeded"));
    await act(async () => {
      await expect(hook.result.current.setRecent(file(2))).resolves.toBeUndefined();
      expect(await hook.result.current.downloadWithProgress(file(2), vi.fn())).toEqual({ ok: true });
    });
    vi.stubGlobal("indexedDB", undefined);
    await act(() => hook.result.current.getRecentFiles());
    expect(hook.result.current.recentFiles.status).toBe("failure");
    await act(() => hook.result.current.getDownloads());
    expect(hook.result.current.downloads.status).toBe("failure");
  });
});
