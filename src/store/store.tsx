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
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { remoteDataSource } from "../api/remoteDataSource";
import { authDataSource } from "../auth/authDataSource";
import type {
  Course,
  SPFile,
  User,
} from "../types";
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

  getCurrentUser(): Promise<void>;

  getPins(): Promise<void>;
  getBookmarks(): Promise<void>;
  getRecentFiles(): Promise<void>;
  getDownloads(): Promise<void>;

  togglePin(courseId: string, pin: boolean): Promise<ActionResult>;
  toggleBookmark(fileId: string, bookmark: boolean): Promise<ActionResult>;

  setRecent(file: SPFile): Promise<void>;
  removeRecent(file: SPFile): Promise<void>;

  downloadWithProgress(
    file: SPFile,
    onProgress: (p: number) => void,
  ): Promise<ActionResult>;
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

  // --- GetCurrentUserCubit --------------------------------------------------
  const getCurrentUser = useCallback(async () => {
    setUser({ status: "loading" });
    try {
      const u = await authDataSource.getCurrentUser();
      setUser({ status: "loaded", data: u });
    } catch (e) {
      setUser({ status: "failure", message: String(e) });
    }
  }, []);

  // --- FetchPinsCubit -------------------------------------------------------
  const getPins = useCallback(async () => {
    setPins((prev) => {
      if (prev.status === "loaded") return prev; // silent in-place refresh below
      return { status: "loading" };
    });
    try {
      const result = await remoteDataSource.fetchPins();
      setPins({ status: "loaded", data: result });
    } catch (e) {
      setPins({ status: "failure", message: String(e) });
    }
  }, []);

  // --- FetchBookmarksCubit --------------------------------------------------
  const getBookmarks = useCallback(async () => {
    setBookmarks((prev) => {
      if (prev.status === "loaded") return prev;
      return { status: "loading" };
    });
    try {
      const result = await remoteDataSource.fetchBookmarks();
      setBookmarks({ status: "loaded", data: result });
    } catch (e) {
      setBookmarks({ status: "failure", message: String(e) });
    }
  }, []);

  // --- FetchRecentFilesCubit ------------------------------------------------
  const getRecentFiles = useCallback(async () => {
    setRecentFiles({ status: "loading" });
    try {
      const result = await remoteDataSource.fetchRecentFiles();
      setRecentFiles({ status: "loaded", data: result });
    } catch (e) {
      setRecentFiles({ status: "failure", message: String(e) });
    }
  }, []);

  // --- FetchDownloadsCubit --------------------------------------------------
  const getDownloads = useCallback(async () => {
    setDownloads({ status: "loading" });
    try {
      const result = await remoteDataSource.fetchDownloads();
      setDownloads({ status: "loaded", data: result });
    } catch (e) {
      setDownloads({ status: "failure", message: String(e) });
    }
  }, []);

  // --- AddPinCubit / RemovePinCubit ----------------------------------------
  const togglePin = useCallback(
    async (courseId: string, pin: boolean): Promise<ActionResult> => {
      try {
        if (pin) await remoteDataSource.addPin(courseId);
        else await remoteDataSource.removePin(courseId);
      } catch (e) {
        return { ok: false, message: String(e) };
      }
      // Refresh the pin list in place, like _fetchPinsCubit.refreshPins().
      try {
        const result = await remoteDataSource.fetchPins();
        setPins({ status: "loaded", data: result });
      } catch (e) {
        setPins({ status: "failure", message: String(e) });
      }
      return { ok: true };
    },
    [],
  );

  // --- AddBookmarkCubit / RemoveBookmarkCubit -------------------------------
  const toggleBookmark = useCallback(
    async (fileId: string, bookmark: boolean): Promise<ActionResult> => {
      try {
        if (bookmark) await remoteDataSource.addBookmark(fileId);
        else await remoteDataSource.removeBookmark(fileId);
      } catch (e) {
        return { ok: false, message: String(e) };
      }
      try {
        const result = await remoteDataSource.fetchBookmarks();
        setBookmarks({ status: "loaded", data: result });
      } catch (e) {
        setBookmarks({ status: "failure", message: String(e) });
      }
      return { ok: true };
    },
    [],
  );

  // --- SetRecentFilesCubit / RemoveRecentFilesCubit -------------------------
  const setRecent = useCallback(async (file: SPFile) => {
    await remoteDataSource.setRecentFiles(file);
    try {
      const list = await remoteDataSource.fetchRecentFiles();
      setRecentFiles({ status: "loaded", data: list });
    } catch {
      /* keep previous state */
    }
  }, []);

  const removeRecent = useCallback(async (file: SPFile) => {
    await remoteDataSource.removeRecentFiles(file);
    try {
      const list = await remoteDataSource.fetchRecentFiles();
      setRecentFiles({ status: "loaded", data: list });
    } catch {
      /* keep previous state */
    }
  }, []);

  // --- DownloadFileCubit ----------------------------------------------------
  const downloadWithProgress = useCallback(
    async (
      file: SPFile,
      onProgress: (p: number) => void,
    ): Promise<ActionResult> => {
      if (isDownloading) return { ok: false, message: "A file is already downloading" };
      isDownloading = true;
      try {
        const url = await remoteDataSource.fetchFile(file.id);
        file.s3Url = url;
        await remoteDataSource.downloadFile(file, onProgress);
        return { ok: true };
      } catch (e) {
        return { ok: false, message: String(e) };
      } finally {
        isDownloading = false;
      }
    },
    [],
  );

  const value = useMemo(
    () => ({
      user,
      pins,
      bookmarks,
      recentFiles,
      downloads,
      getCurrentUser,
      getPins,
      getBookmarks,
      getRecentFiles,
      getDownloads,
      togglePin,
      toggleBookmark,
      setRecent,
      removeRecent,
      downloadWithProgress,
    }),
    [
      user,
      pins,
      bookmarks,
      recentFiles,
      downloads,
      getCurrentUser,
      getPins,
      getBookmarks,
      getRecentFiles,
      getDownloads,
      togglePin,
      toggleBookmark,
      setRecent,
      removeRecent,
      downloadWithProgress,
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
  fetcher: () => Promise<T>,
): {
  state: Loadable<T>;
  reload: () => Promise<void>;
} {
  const [state, setState] = useState<Loadable<T>>({ status: "initial" });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const reload = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const data = await fetcherRef.current();
      setState({ status: "loaded", data });
    } catch (e) {
      setState({ status: "failure", message: String(e) });
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { state, reload };
}
