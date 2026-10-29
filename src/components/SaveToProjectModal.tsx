import { useEffect, useState, useRef } from "react";
import type { SPFile, ProjectMembership } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";
import { ServerException } from "../api/client";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { sanitizeInput } from "../utils/sanitize";

export function SaveToProjectModal({
  file,
  onClose,
}: {
  file: SPFile;
  onClose: () => void;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();

  const [loading, setLoading] = useState(true);
  const [memberships, setMemberships] = useState<ProjectMembership[]>([]);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    async function loadMemberships() {
      try {
        setLoading(true);
        const data = await remoteDataSource.fetchFileProjectMemberships(file.id);
        if (active) {
          setMemberships(data);
          setLoading(false);
        }
      } catch {
        if (active) {
          setLoading(false);
        }
      }
    }
    void loadMemberships();
    return () => {
      active = false;
    };
  }, [file.id]);

  useEffect(() => {
    if (showCreateForm) {
      inputRef.current?.focus();
    }
  }, [showCreateForm]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);


  async function handleToggleMembership(membership: ProjectMembership) {
    if (togglingId) return;
    setTogglingId(membership.id);
    const nextInProject = !membership.inProject;

    // Optimistic update
    setMemberships((prev) =>
      prev.map((m) =>
        m.id === membership.id ? { ...m, inProject: nextInProject } : m,
      ),
    );

    try {
      if (nextInProject) {
        await remoteDataSource.addFileToProject(membership.id, file.id);
        snackbar(`Saved to "${membership.name}"`);
      } else {
        await remoteDataSource.removeFileFromProject(membership.id, file.id);
        snackbar(`Removed from "${membership.name}"`);
      }
      await store.getProjects(true);
      window.dispatchEvent(new CustomEvent("project-updated"));
    } catch (err) {
      // Revert on error
      setMemberships((prev) =>
        prev.map((m) =>
          m.id === membership.id ? { ...m, inProject: !nextInProject } : m,
        ),
      );
      if (err instanceof ServerException) {
        if (
          err.status === 422 &&
          (err.message.toLowerCase().includes("project is full") || err.message.toLowerCase().includes("max 200 files"))
        ) {
          snackbar("This project is full (max 200 files) — remove some files or create a new project");
        } else {
          snackbar(err.message || "Failed to update project. Please try again.");
        }
      } else {
        snackbar("Failed to update project. Please try again.");
      }
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCreateAndAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = sanitizeInput(newProjectName);
    if (!trimmed || creating) return;

    setCreating(true);
    setCreateError(null);
    try {
      const newProj = await remoteDataSource.createProject(trimmed);
      try {
        await remoteDataSource.addFileToProject(newProj.id, file.id);
      } catch (addErr) {
        if (
          addErr instanceof ServerException &&
          addErr.status === 422 &&
          (addErr.message.toLowerCase().includes("project is full") || addErr.message.toLowerCase().includes("max 200 files"))
        ) {
          snackbar("This project is full (max 200 files) — remove some files or create a new project");
        } else if (addErr instanceof ServerException) {
          snackbar(addErr.message);
        }
      }

      setMemberships((prev) => [
        ...prev,
        { id: newProj.id, name: newProj.name, inProject: true },
      ]);
      setNewProjectName("");
      setCreateError(null);
      setShowCreateForm(false);
      snackbar(`Created "${newProj.name}" and saved file`);
      await store.getProjects(true);
      window.dispatchEvent(new CustomEvent("project-updated"));
    } catch (err) {
      if (err instanceof ServerException) {
        if (err.errors?.name) {
          setCreateError(err.errors.name.join(", "));
        } else {
          setCreateError(err.message);
        }
        snackbar(err.message || "Failed to create project");
      } else {
        snackbar("Failed to create project. Please try again.");
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div
      className="sp-sheet-scrim sp-modal-scrim sp-save-to-project-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Save to Project"
    >
      <div
        className="sp-save-to-project-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sp-save-modal-header">
          <div className="sp-save-modal-title-group">
            <svg
              className="sp-save-folder-icon"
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
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
            <div>
              <h3 className="sp-save-modal-title">Save to Project</h3>
              <p className="sp-save-modal-sub" title={file.name}>
                {file.name}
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

        <div className="sp-save-modal-body">
          {loading ? (
            <div className="sp-save-loading">
              <div className="sp-inline-spinner" />
              <span>Loading your projects...</span>
            </div>
          ) : memberships.length === 0 && !showCreateForm ? (
            <div className="sp-save-empty">
              <div className="sp-save-empty-icon">📁</div>
              <p className="sp-save-empty-text">
                You haven&apos;t created any projects yet. Projects help you group and organize study materials for your courses, tests, or mid-terms!
              </p>
            </div>
          ) : (
            <div className="sp-save-list">
              {memberships.map((m) => (
                <label
                  key={m.id}
                  className={`sp-save-item${m.inProject ? " checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    className="sp-save-checkbox"
                    checked={m.inProject}
                    disabled={togglingId === m.id}
                    onChange={() => void handleToggleMembership(m)}
                  />
                  <span className="sp-save-project-name">{m.name}</span>
                  {togglingId === m.id && (
                    <span className="sp-save-item-spinner" />
                  )}
                </label>
              ))}
            </div>
          )}

          {showCreateForm ? (
            <form onSubmit={(e) => void handleCreateAndAdd(e)} className="sp-save-create-form">
              <input
                ref={inputRef}
                type="text"
                className="sp-save-input"
                placeholder="Project title (e.g. Mid-terms Eco)"
                value={newProjectName}
                onChange={(e) => {
                  setNewProjectName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                maxLength={60}
                disabled={creating}
              />
              {createError && <div className="sp-field-error">{createError}</div>}
              <div className="sp-save-create-actions">
                <button
                  type="button"
                  className="sp-btn-secondary"
                  onClick={() => {
                    setShowCreateForm(false);
                    setNewProjectName("");
                    setCreateError(null);
                  }}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sp-btn-primary"
                  disabled={creating || !newProjectName.trim()}
                >
                  {creating ? "Creating..." : "Create & Save"}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="sp-save-new-btn"
              onClick={() => setShowCreateForm(true)}
            >
              <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Create new project</span>
            </button>
          )}
        </div>

        <div className="sp-save-modal-footer">
          <button type="button" className="sp-btn-primary full-width" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
