import { useEffect, useState } from "react";
import type { SPProject } from "../types";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { sanitizeInput } from "../utils/sanitize";

export function CreateProjectModal({ onClose, onCreated }: {
  onClose: () => void;
  onCreated?: (project: SPProject) => void;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [createErrors, setCreateErrors] = useState<Record<string, string[]> | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !creating) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [creating, onClose]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    const name = sanitizeInput(createName);
    const desc = sanitizeInput(createDesc, true);
    if (!name || creating) return;

    setCreating(true);
    setCreateErrors(null);
    const res = await store.createProject(name, desc || undefined);
    setCreating(false);

    if (res.ok) {
      snackbar(`Project "${name}" created!`);
      onClose();
      if (res.project) onCreated?.(res.project);
    } else {
      if (res.errors) {
        setCreateErrors(res.errors);
      }
      snackbar(res.message || "Failed to create project");
    }
  }

  return (
    <div className="sp-sheet-scrim sp-modal-scrim" onClick={onClose}
      role="dialog" aria-modal="true" aria-label="Create New Project">
      <div className="sp-dialog-box" onClick={(e) => e.stopPropagation()}>
        <div className="sp-dialog-header">
          <h3>Create New Project</h3>
          <button
            type="button"
            className="sp-close-btn"
            onClick={() => onClose()}
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <form onSubmit={(e) => void handleCreateProject(e)} className="sp-dialog-form">
          <div className="sp-form-group">
            <label htmlFor="create-project-name">
              Project Title <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <input
              id="create-project-name"
              type="text"
              className="sp-input"
              placeholder="e.g. End Semester Prep, Eco Midterms"
              value={createName}
              onChange={(e) => {
                setCreateName(e.target.value);
                if (createErrors) setCreateErrors(null);
              }}
              maxLength={60}
              required
              autoFocus
            />
            {createErrors?.name && (
              <div className="sp-field-error">{createErrors.name.join(", ")}</div>
            )}
          </div>
          <div className="sp-form-group">
            <label htmlFor="create-project-desc">Description (Optional)</label>
            <textarea
              id="create-project-desc"
              className="sp-input sp-textarea"
              placeholder="What is this collection for?"
              value={createDesc}
              onChange={(e) => {
                setCreateDesc(e.target.value);
                if (createErrors?.description) {
                  setCreateErrors((prev) => prev ? { ...prev, description: [] } : null);
                }
              }}
              rows={3}
              maxLength={255}
            />
            {createErrors?.description && createErrors.description.length > 0 && (
              <div className="sp-field-error">{createErrors.description.join(", ")}</div>
            )}
          </div>
          <div className="sp-dialog-actions">
            <button
              type="button"
              className="sp-btn-secondary"
              onClick={() => {
                onClose();
                setCreateErrors(null);
              }}
              disabled={creating}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="sp-btn-primary"
              disabled={creating || !createName.trim()}
            >
              {creating ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
