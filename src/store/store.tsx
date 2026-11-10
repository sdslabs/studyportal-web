import { trackEvent } from "../services/analytics";
/// The BLoC/cubit layer of the Flutter app, expressed as one React context.
///
/// Each Flutter cubit/state pair (FetchPinsCubit + FetchPinsState, etc.)
/// becomes a slice of store state with the same statuses and the same
/// refresh-in-place semantics.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { remoteDataSource } from "../api/remoteDataSource";
import { useAuth, useOptionalAuth } from "../auth/AuthContext";
import { fileHistory } from "../services/fileHistory";
import { withDeadline } from "../services/deadline";
import { authDataSource } from "../auth/authDataSource";
import type {
  Course,
  SPFile,
  User,
  SPProject,
} from "../types";
import { ServerException } from "../api/client";
import { useSPSnackbar } from "../services/snackbar";

export type Loadable<T> =
  | { status: "initial" }
  | { status: "loading" }
  | { status: "loaded"; data: T }
  | { status: "failure"; message: string };

/** Result of an action whose snackbar text is chosen by the caller. */
export type ActionResult = { ok: true } | { ok: false; message: string };

interface StoreValue {
  user: Loadable<User>;
  pins: Loadable<Course[]>;
  bookmarks: Loadable<SPFile[]>;
  recentFiles: Loadable<SPFile[]>;
  downloads: Loadable<SPFile[]>;
  projects: Loadable<SPProject[]>;

  getCurrentUser(): Promise<void>;

  getPins(): Promise<void>;
  getBookmarks(): Promise<void>;
  getRecentFiles(): Promise<void>;
  getDownloads(): Promise<void>;
  getProjects(force?: boolean): Promise<void>;

  togglePin(courseId: string, pin: boolean): Promise<ActionResult>;
  toggleBookmark(fileId: string, bookmark: boolean): Promise<ActionResult>;
  toggleLike(fileId: string): Promise<{
    ok: boolean;
    action?: "liked" | "unliked";
    likesCount?: number;
    likedByMe?: boolean;
    message?: string;
  }>;

  createProject(name: string, description?: string): Promise<{ ok: boolean; project?: SPProject; message?: string; errors?: Record<string, string[]> }>;
  updateProject(id: string, name: string, description?: string): Promise<{ ok: boolean; project?: SPProject; message?: string; errors?: Record<string, string[]> }>;
  deleteProject(id: string): Promise<ActionResult>;
  addFileToProject(projectId: string, fileId: string): Promise<ActionResult>;
  removeFileFromProject(projectId: string, fileId: string): Promise<ActionResult>;

  setRecent(file: SPFile): Promise<void>;
  removeRecent(file: SPFile): Promise<void>;

  downloadWithProgress(
    file: SPFile,
    onProgress: (p: number) => void,
  ): Promise<ActionResult>;
  cancelDownload(): void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (v == null) throw new Error("useStore outside StoreProvider");
  return v;
}

export function useOptionalStore(): StoreValue | null {
  return useContext(StoreContext);
}

/** Mirrors DownloadFileCubit.isDownloading — one download at a time. */
let isDownloading = false;
export function getIsDownloading() {
  return isDownloading;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { state: authState } = useAuth();
  // A new auth state is a new session, even when the token is a sentinel or
  // the same account signs back in. Old callbacks retain their old session.
  const session = useMemo(() => ({
    authenticated: authState.kind === "loggedIn",
    identity: null as Promise<User> | null,
    requests: new Map<string, Promise<void>>(),
    revisions: new Map<string, number>(),
  }), [authState]);
  const activeSession = useRef<typeof session | null>(session);
  const downloadAbort = useRef<AbortController | null>(null);
  const [renderedSession, setRenderedSession] = useState(session);
  const [user, setUser] = useState<Loadable<User>>({ status: "initial" });
  const [pins, setPins] = useState<Loadable<Course[]>>({ status: "initial" });
  const [bookmarks, setBookmarks] = useState<Loadable<SPFile[]>>({
    status: "initial",
  });
  const [recentFiles, setRecentFiles] = useState<Loadable<SPFile[]>>({
    status: "initial",
  });
  const [downloads, setDownloads] = useState<Loadable<SPFile[]>>({
    status: "initial",
  });
  const [projects, setProjects] = useState<Loadable<SPProject[]>>({
    status: "initial",
  });

  // Reset before rendering children so an account change never displays the
  // previous account's data, even for one frame. Never delete persisted history.
  if (renderedSession !== session) {
    activeSession.current = session;
    setRenderedSession(session);
    setUser({ status: "initial" });
    setPins({ status: "initial" });
    setBookmarks({ status: "initial" });
    setRecentFiles({ status: "initial" });
    setDownloads({ status: "initial" });
    setProjects({ status: "initial" });
  }
  useLayoutEffect(() => {
    activeSession.current = session;
    return () => { activeSession.current = null; downloadAbort.current?.abort(); };
  }, [session]);

  const isCurrent = useCallback(() =>
    session.authenticated && activeSession.current === session, [session]);
  const identity = useCallback(() => {
    session.identity ??= authDataSource.getCurrentUser();
    const pending = session.identity;
    // Allow a failed profile request to be retried.
    void pending.catch(() => {
      if (session.identity === pending) session.identity = null;
    });
    return pending;
  }, [session]);

  // Share concurrent reads. A mutation can supersede a read; only the latest
  // revision in the current session may publish its result.
  const invalidate = useCallback((key: string) => {
    session.revisions.set(key, (session.revisions.get(key) ?? 0) + 1);
    session.requests.delete(key);
  }, [session]);
  const load = useCallback(<T,>(
    key: string,
    set: React.Dispatch<React.SetStateAction<Loadable<T>>>,
    fetcher: () => Promise<T>,
    force = false,
  ): Promise<void> => {
    if (!isCurrent()) return Promise.resolve();
    if (force) invalidate(key);
    const existing = session.requests.get(key);
    if (existing) return existing;
    const revision = session.revisions.get(key) ?? 0;
    const current = () => isCurrent() && (session.revisions.get(key) ?? 0) === revision;
    set(prev => prev.status === "loaded" ? prev : { status: "loading" });
    const pending = (async () => {
      try {
        const data = await fetcher();
        if (current()) set({ status: "loaded", data });
      } catch (e) {
        if (current()) set({ status: "failure", message: String(e) });
      }
    })();
    session.requests.set(key, pending);
    void pending.finally(() => {
      if (session.requests.get(key) === pending) session.requests.delete(key);
    });
    return pending;
  }, [session, isCurrent, invalidate]);

  const getCurrentUser = useCallback(() =>
    load("user", setUser, identity), [load, identity]);

  // --- FetchPinsCubit -------------------------------------------------------
  const getPins = useCallback(() =>
    load("pins", setPins, () => remoteDataSource.fetchPins()), [load]);

  // --- FetchBookmarksCubit --------------------------------------------------
  const getBookmarks = useCallback(() =>
    load("bookmarks", setBookmarks, () => remoteDataSource.fetchBookmarks()), [load]);

  // --- Local file history ---------------------------------------------------
  const getRecentFiles = useCallback(() => load("recents", setRecentFiles, async () => {
    const u = await identity();
    return isCurrent() ? remoteDataSource.fetchRecentFiles(u.id) : [];
  }), [identity, isCurrent, load]);

  const getDownloads = useCallback(() => load("downloads", setDownloads, async () => {
    const u = await identity();
    return isCurrent() ? remoteDataSource.fetchDownloads(u.id) : [];
  }), [identity, isCurrent, load]);

  useEffect(() => {
    if (session.authenticated) {
      void getCurrentUser();
      void getRecentFiles();
      void getDownloads();
    }
  }, [session, getCurrentUser, getRecentFiles, getDownloads]);

  // --- AddPinCubit / RemovePinCubit ----------------------------------------
  const togglePin = useCallback(
    async (courseId: string, pin: boolean): Promise<ActionResult> => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        if (pin) await remoteDataSource.addPin(courseId);
        else await remoteDataSource.removePin(courseId);
      } catch (e) {
        return { ok: false, message: String(e) };
      }
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      // Refresh the pin list in place, like _fetchPinsCubit.refreshPins().
      await load("pins", setPins, () => remoteDataSource.fetchPins(), true);
      return { ok: true };
    },
    [isCurrent, load],
  );

  // --- AddBookmarkCubit / RemoveBookmarkCubit -------------------------------
  const toggleBookmark = useCallback(
    async (fileId: string, bookmark: boolean): Promise<ActionResult> => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        if (bookmark) await remoteDataSource.addBookmark(fileId);
        else await remoteDataSource.removeBookmark(fileId);
      } catch (e) {
        return { ok: false, message: String(e) };
      }
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      await load("bookmarks", setBookmarks, () => remoteDataSource.fetchBookmarks(), true);
      return { ok: true };
    },
    [isCurrent, load],
  );

  // --- ToggleLike -----------------------------------------------------------
  const updateFileLikesInStore = useCallback((fileId: string, likesCount: number, likedByMe: boolean) => {
    const updateList = (list: SPFile[]) => {
      let changed = false;
      const next = list.map((f) => {
        if (f.id === fileId) {
          changed = true;
          return { ...f, likesCount, likedByMe };
        }
        return f;
      });
      return changed ? next : list;
    };

    setRecentFiles((prev) =>
      prev.status === "loaded" ? { ...prev, data: updateList(prev.data) } : prev,
    );
    setBookmarks((prev) =>
      prev.status === "loaded" ? { ...prev, data: updateList(prev.data) } : prev,
    );
    setDownloads((prev) =>
      prev.status === "loaded" ? { ...prev, data: updateList(prev.data) } : prev,
    );
    setProjects((prev) => {
      if (prev.status !== "loaded") return prev;
      let projChanged = false;
      const nextData = prev.data.map((p) => {
        if (!p.files) return p;
        const updatedFiles = updateList(p.files);
        if (updatedFiles !== p.files) projChanged = true;
        return updatedFiles === p.files ? p : { ...p, files: updatedFiles };
      });
      return projChanged ? { ...prev, data: nextData } : prev;
    });
  }, []);

  const toggleLike = useCallback(
    async (fileId: string): Promise<{ ok: boolean; action?: "liked" | "unliked"; likesCount?: number; likedByMe?: boolean; message?: string }> => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        const res = await remoteDataSource.toggleLike(fileId);
        if (res.likesCount != null && res.likedByMe != null) {
          updateFileLikesInStore(fileId, res.likesCount, res.likedByMe);
          window.dispatchEvent(
            new CustomEvent("sp-file-like-changed", {
              detail: { fileId, likesCount: res.likesCount, likedByMe: res.likedByMe },
            }),
          );
        }
        return { ok: true, action: res.action, likesCount: res.likesCount, likedByMe: res.likedByMe };
      } catch (e) {
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, updateFileLikesInStore],
  );

  // --- Projects -------------------------------------------------------------
  const getProjects = useCallback(
    (force = false) =>
      load("projects", setProjects, () => remoteDataSource.fetchProjects(), force),
    [load],
  );

  const createProject = useCallback(
    async (name: string, description?: string) => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        const p = await remoteDataSource.createProject(name, description);
        await getProjects(true);
        return { ok: true, project: p };
      } catch (e) {
        if (e instanceof ServerException) {
          return { ok: false, message: e.message, errors: e.errors };
        }
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, getProjects],
  );

  const updateProject = useCallback(
    async (id: string, name: string, description?: string) => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        const p = await remoteDataSource.updateProject(id, name, description);
        await getProjects(true);
        return { ok: true, project: p };
      } catch (e) {
        if (e instanceof ServerException) {
          return { ok: false, message: e.message, errors: e.errors };
        }
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, getProjects],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        await remoteDataSource.deleteProject(id);
        await getProjects(true);
        return { ok: true } as ActionResult;
      } catch (e) {
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, getProjects],
  );

  const addFileToProject = useCallback(
    async (projectId: string, fileId: string) => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        await remoteDataSource.addFileToProject(projectId, fileId);
        await getProjects(true);
        return { ok: true } as ActionResult;
      } catch (e) {
        if (e instanceof ServerException) {
          if (
            e.status === 422 &&
            (e.message.toLowerCase().includes("project is full") || e.message.toLowerCase().includes("max 200 files"))
          ) {
            return {
              ok: false,
              message: "This project is full (max 200 files). Remove some files or create a new project",
            };
          }
          return { ok: false, message: e.message };
        }
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, getProjects],
  );

  const removeFileFromProject = useCallback(
    async (projectId: string, fileId: string) => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      try {
        await remoteDataSource.removeFileFromProject(projectId, fileId);
        await getProjects(true);
        return { ok: true } as ActionResult;
      } catch (e) {
        return { ok: false, message: String(e) };
      }
    },
    [isCurrent, getProjects],
  );

  // --- SetRecentFilesCubit / RemoveRecentFilesCubit -------------------------
  const setRecent = useCallback(async (file: SPFile) => {
    if (!isCurrent()) return;
    try {
      const u = await identity();
      if (!isCurrent()) return;
      await remoteDataSource.setRecentFiles(file, u.id);
      if (!isCurrent()) return;
      await load("recents", setRecentFiles, () => remoteDataSource.fetchRecentFiles(u.id), true);
    } catch { /* History must not prevent opening a file. */ }
  }, [identity, isCurrent, load]);

  const removeRecent = useCallback(async (file: SPFile) => {
    if (!isCurrent()) return;
    try {
      const u = await identity();
      if (!isCurrent()) return;
      await remoteDataSource.removeRecentFiles(file, u.id);
      if (!isCurrent()) return;
      await load("recents", setRecentFiles, () => remoteDataSource.fetchRecentFiles(u.id), true);
    } catch { /* Keep previous state when storage is unavailable. */ }
  }, [identity, isCurrent, load]);

  // --- DownloadFileCubit ----------------------------------------------------
  const cancelDownload = useCallback(() => downloadAbort.current?.abort(), []);
  const downloadWithProgress = useCallback(
    async (
      file: SPFile,
      onProgress: (p: number) => void,
    ): Promise<ActionResult> => {
      if (!isCurrent()) return { ok: false, message: "Session changed" };
      if (isDownloading) return { ok: false, message: "A file is already downloading" };
      trackEvent("download_clicked", { file_id: file.id, course_code: file.courseCode, file_type: file.type, source: "file_menu" });
      isDownloading = true;
      const controller = new AbortController();
      downloadAbort.current = controller;
      try {
        return await withDeadline(async signal => {
          const u = await identity();
          signal.throwIfAborted();
          if (!isCurrent()) return { ok: false, message: "Session changed" };
          const url = await remoteDataSource.fetchFile(file.id, signal);
          if (!isCurrent()) return { ok: false, message: "Session changed" };
          file.s3Url = url;
          await remoteDataSource.downloadFile(file, (p) => {
            if (isCurrent()) onProgress(p);
          }, signal);
          signal.throwIfAborted();
          if (!isCurrent()) return { ok: false, message: "Session changed" };
          try {
            await fileHistory.add(u.id, "downloads", file);
            if (isCurrent()) await load("downloads", setDownloads, () => remoteDataSource.fetchDownloads(u.id), true);
          } catch { /* A successful transfer remains successful if history fails. */ }
          if (!isCurrent()) return { ok: false, message: "Session changed" };
          return { ok: true } as ActionResult;
        }, { signal: controller.signal });
      } catch (e) {
        return { ok: false, message: String(e) };
      } finally {
        if (downloadAbort.current === controller) downloadAbort.current = null;
        isDownloading = false;
      }
    },
    [identity, isCurrent, load],
  );

  const value = useMemo(
    () => ({
      user,
      pins,
      bookmarks,
      recentFiles,
      downloads,
      projects,
      getCurrentUser,
      getPins,
      getBookmarks,
      getRecentFiles,
      getDownloads,
      getProjects,
      togglePin,
      toggleBookmark,
      toggleLike,
      createProject,
      updateProject,
      deleteProject,
      addFileToProject,
      removeFileFromProject,
      setRecent,
      removeRecent,
      downloadWithProgress,
      cancelDownload,
    }),
    [
      user,
      pins,
      bookmarks,
      recentFiles,
      downloads,
      projects,
      getCurrentUser,
      getPins,
      getBookmarks,
      getRecentFiles,
      getDownloads,
      getProjects,
      togglePin,
      toggleBookmark,
      toggleLike,
      createProject,
      updateProject,
      deleteProject,
      addFileToProject,
      removeFileFromProject,
      setRecent,
      removeRecent,
      downloadWithProgress,
      cancelDownload,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Generic per-page fetch state — the shape of every simple fetch cubit
// (FetchBranchesCubit, FetchCoursesCubit, GetActivitiesCubit, …).
// ---------------------------------------------------------------------------

export function useLoadable<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  key: string | null = null,
): {
  state: Loadable<T>;
  reload: () => Promise<void>;
} {
  const auth = useOptionalAuth();
  const scope = useMemo(() => ({}), [key, auth?.state]);
  const [result, setResult] = useState<{ scope: object; state: Loadable<T> }>({
    scope, state: { status: "initial" },
  });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const active = useRef<object | null>(scope);
  const pending = useRef<{
    scope: object; controller: AbortController; promise: Promise<void>;
  } | null>(null);

  useLayoutEffect(() => {
    active.current = scope;
    if (pending.current && pending.current.scope !== scope) pending.current.controller.abort();
    return () => {
      active.current = null;
      const request = pending.current;
      // StrictMode immediately sets up the same scope again. Cancel only on
      // a real unmount or dependency change, retaining the shared initial read.
      queueMicrotask(() => {
        if (active.current !== scope && request?.scope === scope) request.controller.abort();
      });
    };
  }, [scope]);

  const reload = useCallback((): Promise<void> => {
    if (active.current !== scope) return Promise.resolve();
    if (pending.current?.scope === scope && !pending.current.controller.signal.aborted)
      return pending.current.promise;
    const controller = new AbortController();
    setResult({ scope, state: { status: "loading" } });
    const current = () => active.current === scope && !controller.signal.aborted;
    const promise = (async () => {
      try {
        const data = await fetcherRef.current(controller.signal);
        if (current()) setResult({ scope, state: { status: "loaded", data } });
      } catch (e) {
        if (current()) setResult({ scope, state: { status: "failure", message: String(e) } });
      }
    })();
    const request = { scope, controller, promise };
    pending.current = request;
    void promise.finally(() => { if (pending.current === request) pending.current = null; });
    return promise;
  }, [scope]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { state: result.scope === scope ? result.state : { status: "loading" }, reload };
}
