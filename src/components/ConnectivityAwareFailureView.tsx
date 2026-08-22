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
