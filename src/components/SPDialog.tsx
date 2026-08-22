/// Generic modal dialog — the AlertDialog shape the Flutter app shows for
/// logout confirmation, upload/request/report success, etc.
import { useEffect, type ReactNode } from "react";

export function SPDialog({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sp-dialog-scrim" onClick={onClose}>
      <div className="sp-dialog" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/// Success dialog used after upload / request / report submission.
export function SuccessDialog({
  title,
  message,
  action,
  onClose,
}: {
  title: string;
  message: string;
  /** Optional extra action node (e.g. Request page's "Check Status"). */
  action?: ReactNode;
  onClose: () => void;
}) {
  return (
    <SPDialog onClose={onClose}>
      <div className="sp-success-dialog">
        <div className="check-icon">
          <svg width={48} height={48} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M16.59 7.58L10 14.17l-2.59-2.58L6 13l4 4 8-8zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z" />
          </svg>
        </div>
        <h3>{title}</h3>
        <p>{message}</p>
      </div>
      <div className="sp-dialog-actions">
        {action ?? (
          <button className="sp-text-btn" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </SPDialog>
  );
}
