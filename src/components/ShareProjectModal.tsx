import { useState, useEffect } from "react";
import type { SPProject } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";
import { useSPSnackbar } from "../services/snackbar";

export function ShareProjectModal({
  project,
  onClose,
  onUpdate,
}: {
  project: SPProject;
  onClose: () => void;
  onUpdate: (p: SPProject) => void;
}) {
  const snackbar = useSPSnackbar();
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPublic, setIsPublic] = useState(project.isPublic);
  const [shareToken, setShareToken] = useState(project.shareToken);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const shareUrl =
    typeof window !== "undefined" && shareToken
      ? `${window.location.origin}/s/${shareToken}`
      : "";

  async function handleEnableShare() {
    setLoading(true);
    try {
      const res = await remoteDataSource.enableProjectShare(project.id);
      setIsPublic(true);
      setShareToken(res.shareToken);
      onUpdate({ ...project, isPublic: true, shareToken: res.shareToken });
      snackbar("Share link generated!");
    } catch {
      snackbar("Failed to generate share link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDisableShare() {
    setLoading(true);
    try {
      await remoteDataSource.disableProjectShare(project.id);
      setIsPublic(false);
      setShareToken(null);
      onUpdate({ ...project, isPublic: false, shareToken: null });
      snackbar("Project is now private. Previous links will no longer work.");
    } catch {
      snackbar("Failed to disable link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      snackbar("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      snackbar("Failed to copy link.");
    }
  }

  return (
    <div
      className="sp-sheet-scrim sp-modal-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Share project"
    >
      <div
        className="sp-share-project-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sp-save-modal-header">
          <div className="sp-save-modal-title-group">
            <svg
              className="sp-share-modal-icon"
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            <div>
              <h3 className="sp-save-modal-title">Share Project</h3>
              <p className="sp-save-modal-sub" title={project.name}>
                {project.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="sp-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="sp-share-modal-body">
          {isPublic && shareToken ? (
            <div className="sp-share-active-block">
              <div className="sp-share-status-row">
                <span className="sp-share-indicator active" />
                <span className="sp-share-status-text">Public link is active</span>
              </div>
              <p className="sp-share-desc">
                Anyone with this link can view the files in this project in read-only mode.
              </p>

              <div className="sp-share-url-box">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="sp-share-url-input"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <button
                  type="button"
                  className="sp-btn-primary sp-copy-btn"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <>
                      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>

              <div className="sp-share-revoke-wrap">
                <button
                  type="button"
                  className="sp-btn-danger-outline"
                  onClick={() => void handleDisableShare()}
                  disabled={loading}
                >
                  {loading ? "Revoking..." : "Revoke Public Link"}
                </button>
              </div>
            </div>
          ) : (
            <div className="sp-share-inactive-block">
              <div className="sp-share-lock-icon">🔒</div>
              <h4 className="sp-share-inactive-title">This project is currently private</h4>
              <p className="sp-share-desc">
                Generate a shareable link so your friends or classmates can view and study with this collection.
              </p>
              <button
                type="button"
                className="sp-btn-primary full-width"
                onClick={() => void handleEnableShare()}
                disabled={loading}
              >
                {loading ? "Generating Link..." : "Create Shareable Link"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
