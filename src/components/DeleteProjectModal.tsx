import { useEffect } from "react";
import type { SPProject } from "../types";

export interface DeleteProjectModalProps {
  project: SPProject;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  deleting?: boolean;
}

export function DeleteProjectModal({
  project,
  onClose,
  onConfirm,
  deleting = false,
}: DeleteProjectModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, deleting]);

  return (
    <div
      className="sp-sheet-scrim sp-modal-scrim"
      onClick={deleting ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Delete Project"
    >
      <div
        className="sp-dialog-box sp-delete-project-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sp-dialog-header">
          <h3>Delete Project</h3>
          <button
            type="button"
            className="sp-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={deleting}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="sp-delete-project-body">
          <p className="sp-delete-project-prompt">
            Are you sure you want to delete <strong>{project.name}</strong>?
          </p>
        </div>

        <div className="sp-dialog-actions sp-delete-project-actions">
          <button
            type="button"
            className="sp-btn-secondary"
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="sp-btn-danger"
            onClick={() => void onConfirm()}
            disabled={deleting}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
