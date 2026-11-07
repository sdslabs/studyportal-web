/// Port of connectivity_aware_failure_view.dart.
///
/// On web, connectivity_plus reports navigator.onLine — true whenever an
/// interface exists. The offline UI is correspondingly coarse.
import { useEffect, useState, type ReactNode } from "react";
import { Loader } from "./Loader";
import { SPMaterialButton } from "./SPMaterialButton";
import { RefreshIcon, WifiOffIcon } from "./icons";

const NO_INTERNET = "No Internet Connection";
const CHECK_CONNECTION = "Please check your connection and try again.";

function useIsOnline(): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export function BackendFailureView({
  title = "Unable to connect to StudyPortal",
  message,
  onRetry,
  onSecondaryAction,
  secondaryActionText,
  retryButtonText = "Retry",
}: {
  title?: string;
  message?: string;
  onRetry?: (() => void) | null;
  onSecondaryAction?: (() => void) | null;
  secondaryActionText?: string;
  retryButtonText?: string;
}) {
  return (
    <div className="sp-failure-view" role="alert">
      <div className="column">
        <div className="sp-failure-icon-wrap" aria-hidden="true">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="sp-server-down-icon"
          >
            <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
            <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
            <line x1="6" y1="6" x2="6.01" y2="6" strokeWidth="2.5" />
            <line x1="6" y1="18" x2="6.01" y2="18" strokeWidth="2.5" />
            <path d="M13 18h5" />
            <path d="M15 6l4 4m0-4l-4 4" />
          </svg>
        </div>
        <h3>{title}</h3>
        <p className="sp-failure-description">
          We couldn&apos;t connect to StudyPortal servers. The backend might be temporarily down or undergoing maintenance.
        </p>
        {message && (
          <div className="sp-failure-detail" title={message}>
            {message}
          </div>
        )}
        <div className="sp-failure-actions">
          {onRetry != null && (
            <div className="retry-wrap">
              <SPMaterialButton
                text={retryButtonText}
                onTap={onRetry}
                icon={<RefreshIcon size={20} />}
              />
            </div>
          )}
          {onSecondaryAction != null && secondaryActionText && (
            <button
              type="button"
              className="sp-text-btn sp-failure-secondary-btn"
              onClick={onSecondaryAction}
            >
              {secondaryActionText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ConnectivityAwareFailureView({
  onlineErrorBuilder,
  onRetry,
  inline = false,
}: {
  onlineErrorBuilder: () => ReactNode;
  onRetry?: (() => void) | null;
  inline?: boolean;
}) {
  const isOnline = useIsOnline();

  if (isOnline == null) return inline ? null : <Loader />;
  if (!isOnline) {
    if (inline) {
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <WifiOffIcon size={16} style={{ color: "#808080" }} />
          <span style={{ color: "#808080", fontSize: 14 }}>{NO_INTERNET}</span>
        </div>
      );
    }
    return (
      <div className="sp-failure-view">
        <div className="column">
          <WifiOffIcon size={64} className="offline-icon" />
          <h3>{NO_INTERNET}</h3>
          <p>{CHECK_CONNECTION}</p>
          {onRetry != null && (
            <div className="retry-wrap">
              <SPMaterialButton
                text="Retry"
                onTap={onRetry}
                icon={<RefreshIcon size={24} />}
              />
            </div>
          )}
        </div>
      </div>
    );
  }
  return <>{onlineErrorBuilder()}</>;
}
