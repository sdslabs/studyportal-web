/// Port of lib/core/services/snackbar_service.dart — a single app-level
/// SnackBar host driven from anywhere via showSPSnackBar().
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ActiveSnackBar {
  id: number;
  content: string;
  durationMs: number | null; // null = default 4s
}

const SnackbarContext = createContext<(message: string) => void>(() => {});
const DownloadSnackbarContext = createContext<{
  show(label: string, percent: number): void;
  hide(): void;
}>({ show: () => {}, hide: () => {} });

export function useSPSnackbar() {
  return useContext(SnackbarContext);
}

export function useDownloadSnackbar() {
  return useContext(DownloadSnackbarContext);
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ActiveSnackBar | null>(null);
  const nextId = useRef(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [progress, setProgress] = useState<{
    label: string;
    percent: number;
  } | null>(null);

  const hideCurrent = useCallback(() => {
    if (timer.current != null) clearTimeout(timer.current);
    timer.current = null;
    setCurrent(null);
    setProgress(null);
  }, []);

  const showSPSnackBar = useCallback(
    (message: string) => {
      if (timer.current != null) clearTimeout(timer.current);
      const id = nextId.current++;
      setProgress(null);
      setCurrent({ id, content: message, durationMs: null });
      timer.current = setTimeout(hideCurrent, 4000);
    },
    [hideCurrent],
  );

  /// The special floating download-progress snackbar
  /// (see FileTileView.showDownloadSnackbar).
  const showDownloadSnackbar = useCallback((label: string, percent: number) => {
    setProgress({ label, percent });
  }, []);

  /// The special floating download-progress snackbar
  /// (see FileTileView.showDownloadSnackbar).
  const download = {
    show: (label: string, percent: number) => setProgress({ label, percent }),
    hide: () => setProgress(null),
  };

  return (
    <DownloadSnackbarContext.Provider value={download}>
      <SnackbarContext.Provider value={showSPSnackBar}>
        {children}
        {progress != null && (
          <div className="sp-snackbar sp-snackbar-floating">
            <div className="sp-snackbar-download">
              <div className="sp-snackbar-download-title">
                {progress.label}
              </div>
              <div className="sp-snackbar-download-row">
                <div className="sp-linear-progress">
                  <div
                    className="sp-linear-progress-bar"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <span className="sp-snackbar-download-percent">
                  {progress.percent}%
                </span>
              </div>
            </div>
          </div>
        )}
        {current != null && progress == null && (
          <div className="sp-snackbar" onClick={hideCurrent}>
            {current.content}
          </div>
        )}
      </SnackbarContext.Provider>
    </DownloadSnackbarContext.Provider>
  );
}
