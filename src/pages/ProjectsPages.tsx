import { useState, useEffect, useMemo, useCallback } from "react";
import type { SPProject, SPFile, FileType } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";
import { useStore } from "../store/store";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { useSPSnackbar } from "../services/snackbar";
import { PageHead } from "./HomePages";
import { FileTile } from "../components/FileTile";
import { ProjectCard, NewProjectCard, SP_PROJECT_COLORS } from "../components/ProjectCard";
import { ShareProjectModal } from "../components/ShareProjectModal";
import { DeleteProjectModal } from "../components/DeleteProjectModal";
import { SPSelect } from "../components/SPSelect";
import { ConnectivityAwareFailureView } from "../components/ConnectivityAwareFailureView";
import { sanitizeInput } from "../utils/sanitize";
import {
  ProjectCardSkeleton,
  ProjectDetailPageSkeleton,
  SharedProjectPageSkeleton,
} from "../components/Loader";

// ---------------------------------------------------------------------------
// Constants & Types
// ---------------------------------------------------------------------------

export const PROJECT_FILE_TYPE_OPTIONS: { label: string; value: FileType }[] = [
  { label: "Notes", value: "notes" },
  { label: "TUTs", value: "tutorial" },
  { label: "PYQs", value: "pyq" },
  { label: "Books", value: "book" },
  { label: "Other", value: "other" },
];

// ---------------------------------------------------------------------------
// 1. ProjectsListPage
// ---------------------------------------------------------------------------

export function ProjectsListPage() {
  const store = useStore();
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();

  const { projects, getProjects, deleteProject } = store;

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [createErrors, setCreateErrors] = useState<Record<string, string[]> | null>(null);
  const [creating, setCreating] = useState(false);

  const [editProject, setEditProject] = useState<SPProject | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editErrors, setEditErrors] = useState<Record<string, string[]> | null>(null);
  const [editing, setEditing] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<SPProject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [shareProject, setShareProject] = useState<SPProject | null>(null);

  useEffect(() => {
    void getProjects();
  }, [getProjects]);

  useEffect(() => {
    const handleUpdate = () => void getProjects(true);
    window.addEventListener("project-updated", handleUpdate);
    return () => window.removeEventListener("project-updated", handleUpdate);
  }, [getProjects]);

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
      setCreateModalOpen(false);
      setCreateName("");
      setCreateDesc("");
      setCreateErrors(null);
      if (res.project) {
        nav.push({ type: "projectDetail", projectId: res.project.id });
      }
    } else {
      if (res.errors) {
        setCreateErrors(res.errors);
      }
      snackbar(res.message || "Failed to create project");
    }
  }

  async function handleEditProject(e: React.FormEvent) {
    e.preventDefault();
    if (!editProject || editing) return;
    const name = sanitizeInput(editName);
    const desc = sanitizeInput(editDesc, true);
    if (!name) return;

    setEditing(true);
    setEditErrors(null);
    const res = await store.updateProject(editProject.id, name, desc || undefined);
    setEditing(false);

    if (res.ok) {
      snackbar("Project updated");
      setEditProject(null);
      setEditErrors(null);
    } else {
      if (res.errors) {
        setEditErrors(res.errors);
      }
      snackbar(res.message || "Failed to update project");
    }
  }

  async function handleDeleteProject() {
    if (!deleteConfirm || deleting) return;
    setDeleting(true);
    const res = await deleteProject(deleteConfirm.id);
    setDeleting(false);

    if (res.ok) {
      snackbar(`Deleted "${deleteConfirm.name}"`);
      setDeleteConfirm(null);
    } else {
      snackbar(res.message || "Failed to delete project");
    }
  }

  const projectList = projects.status === "loaded" ? projects.data : [];

  return (
    <>
      <div className="sp-page sp-projects-page">
        <div className="sp-page-header sp-projects-head">
          <div className="sp-page-title">Projects</div>
          <div className="sp-page-subtitle">
            Organize study material, notes, and exam papers in custom collections.
          </div>
        </div>

        {projects.status === "loading" && projectList.length === 0 ? (
          <div className="sp-scroll-section">
            <div className="sp-projects-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <ProjectCardSkeleton key={n} />
              ))}
            </div>
          </div>
        ) : projects.status === "failure" ? (
          <ConnectivityAwareFailureView
            onRetry={() => void getProjects(true)}
            onlineErrorBuilder={() => (
              <div className="sp-failure-view">
                <p>Failed to load projects: {projects.message}</p>
                <button type="button" className="sp-text-btn" onClick={() => void getProjects(true)}>
                  Retry
                </button>
              </div>
            )}
          />
        ) : (
          <div className="sp-scroll-section">
            <div className="sp-projects-grid">
              <NewProjectCard onClick={() => setCreateModalOpen(true)} />
              {projectList.map((p, index) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  colorIndex={index}
                  onClick={() => nav.push({ type: "projectDetail", projectId: p.id })}
                  onShare={(proj) => setShareProject(proj)}
                  onEdit={(proj) => {
                    setEditProject(proj);
                    setEditName(proj.name);
                    setEditDesc(proj.description || "");
                  }}
                  onDelete={(proj) => setDeleteConfirm(proj)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {createModalOpen && (
        <div className="sp-sheet-scrim sp-modal-scrim" onClick={() => setCreateModalOpen(false)}>
          <div className="sp-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="sp-dialog-header">
              <h3>Create New Project</h3>
              <button
                type="button"
                className="sp-close-btn"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateProject(e)} className="sp-dialog-form">
              <div className="sp-form-group">
                <label htmlFor="create-project-name">Project Title *</label>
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
                    setCreateModalOpen(false);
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
      )}

      {/* Edit Project Modal */}
      {editProject && (
        <div className="sp-sheet-scrim sp-modal-scrim" onClick={() => setEditProject(null)}>
          <div className="sp-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="sp-dialog-header">
              <h3>Edit Project</h3>
              <button
                type="button"
                className="sp-close-btn"
                onClick={() => setEditProject(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <form onSubmit={(e) => void handleEditProject(e)} className="sp-dialog-form">
              <div className="sp-form-group">
                <label htmlFor="edit-project-name">Project Title *</label>
                <input
                  id="edit-project-name"
                  type="text"
                  className="sp-input"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editErrors) setEditErrors(null);
                  }}
                  maxLength={60}
                  required
                  autoFocus
                />
                {editErrors?.name && (
                  <div className="sp-field-error">{editErrors.name.join(", ")}</div>
                )}
              </div>
              <div className="sp-form-group">
                <label htmlFor="edit-project-desc">Description</label>
                <textarea
                  id="edit-project-desc"
                  className="sp-input sp-textarea"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  maxLength={255}
                />
              </div>
              <div className="sp-dialog-actions">
                <button
                  type="button"
                  className="sp-btn-secondary"
                  onClick={() => {
                    setEditProject(null);
                    setEditErrors(null);
                  }}
                  disabled={editing}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sp-btn-primary"
                  disabled={editing || !editName.trim()}
                >
                  {editing ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <DeleteProjectModal
          project={deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          onConfirm={handleDeleteProject}
          deleting={deleting}
        />
      )}

      {/* Share Modal */}
      {shareProject && (
        <ShareProjectModal
          project={shareProject}
          onClose={() => setShareProject(null)}
          onUpdate={(updated) => {
            setShareProject(updated);
            void store.getProjects(true);
          }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Reusable Project Files Section (Same structure as FileTabs + 2-col grid)
// ---------------------------------------------------------------------------

export function ProjectFilesSection({
  projectName,
  files,
  bookmarkedIds,
  bookmarkReady,
  onRemoveFromProject,
  isReadOnly = false,
}: {
  projectName: string;
  files: SPFile[];
  bookmarkedIds: Set<string>;
  bookmarkReady: boolean;
  onRemoveFromProject?: (fileId: string) => void;
  isReadOnly?: boolean;
}) {
  const nav = useDestinationNav();
  const [query, setQuery] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<Set<FileType>>(new Set());
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);

  // Unique courses represented in this project
  const allCourses = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.courseCode) set.add(f.courseCode);
      else set.add("General");
    }
    return Array.from(set).sort();
  }, [files]);

  // Filtered files based on search query, multi-select types, and course dropdown
  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      // Search query check
      if (q) {
        const matchesName = f.name.toLowerCase().includes(q);
        const matchesCourse = f.courseCode ? f.courseCode.toLowerCase().includes(q) : false;
        const matchesDesc = f.description ? f.description.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesCourse && !matchesDesc) return false;
      }

      // Multi-select file type check (empty set = All types)
      if (selectedTypes.size > 0 && !selectedTypes.has(f.type)) {
        return false;
      }

      // Course dropdown check (null = All courses)
      if (selectedCourse !== null) {
        const course = f.courseCode || "General";
        if (course !== selectedCourse) return false;
      }

      return true;
    });
  }, [files, query, selectedTypes, selectedCourse]);

  function handleToggleType(type: FileType) {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }

  return (
    <div className="sp-project-files-container">
      {/* Search Bar matching FileTabs */}
      <div className="sp-search-field">
        <span className="prefix">
          <img src="/svgs/search_icon.svg" alt="" width={20} height={20} />
        </span>
        <input
          value={query}
          placeholder={`Search files in ${projectName}...`}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search files in project"
        />
        {query.trim() && (
          <button
            type="button"
            className="sp-search-clear-btn"
            onClick={() => setQuery("")}
            aria-label="Clear search"
          >
            &times;
          </button>
        )}
      </div>

      {/* Filter Tabs Bar (Multi-select Types Chips + Course Dropdown) */}
      <div className="sp-filter-tabs-bar sp-project-filter-bar">
        {/* Scrollable Type Chips with Multi-Select */}
        <div className="sp-filter-tabs-scroll" role="tablist" aria-label="Filter by file type">
          <button
            type="button"
            className={`sp-chip${selectedTypes.size === 0 ? " selected" : ""}`}
            onClick={() => setSelectedTypes(new Set())}
            aria-pressed={selectedTypes.size === 0}
          >
            All
          </button>
          {PROJECT_FILE_TYPE_OPTIONS.map((opt) => {
            const isSelected = selectedTypes.has(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                className={`sp-chip${isSelected ? " selected" : ""}`}
                onClick={() => handleToggleType(opt.value)}
                aria-pressed={isSelected}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Course Dropdown Selector */}
        {allCourses.length > 0 && (
          <div className="sp-file-year-dropdown-container sp-project-course-dropdown-container">
            <SPSelect
              id="sp-project-course-select"
              aria-label="Filter files by course"
              variant="filter"
              value={selectedCourse ?? ""}
              placeholder={`All Courses (${files.length})`}
              options={[
                { value: "", label: `All Courses (${files.length})` },
                ...allCourses.map((c) => {
                  const cnt = files.filter((f) => (f.courseCode || "General") === c).length;
                  return { value: c, label: `${c} (${cnt})` };
                }),
              ]}
              searchable={allCourses.length > 6}
              onChange={(val) => {
                setSelectedCourse(val === "" ? null : val);
              }}
            />
          </div>
        )}
      </div>

      {/* Files Display */}
      {filteredFiles.length === 0 ? (
        <div className="sp-file-scroll-section empty">
          <div className="sp-file-empty">No files found</div>
        </div>
      ) : (
        <div className="sp-file-scroll-section">
          <div className="sp-file-grid cols-2">
            {filteredFiles.map((file) => (
              <div key={file.id} className="sp-file-item-wrap">
                <FileTile
                  file={file}
                  isBookmarked={bookmarkedIds.has(file.id)}
                  bookmarkReady={bookmarkReady}
                  showCourse={true}
                  onRemoveFromProject={
                    !isReadOnly && onRemoveFromProject
                      ? () => onRemoveFromProject(file.id)
                      : undefined
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. ProjectDetailPage
// ---------------------------------------------------------------------------

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const store = useStore();
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();

  const [project, setProject] = useState<SPProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editing, setEditing] = useState(false);

  const loadProject = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await remoteDataSource.fetchProject(projectId);
      setProject(data);
      setEditName(data.name);
      setEditDesc(data.description || "");
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  useEffect(() => {
    const handleUpdate = () => {
      void loadProject();
    };
    window.addEventListener("project-updated", handleUpdate);
    return () => window.removeEventListener("project-updated", handleUpdate);
  }, [loadProject]);

  async function handleRemoveFile(fileId: string) {
    if (!project) return;
    try {
      await store.removeFileFromProject(project.id, fileId);
      setProject((prev) =>
        prev ? { ...prev, files: (prev.files || []).filter((f) => f.id !== fileId) } : prev,
      );
      void store.getProjects(true);
      window.dispatchEvent(new CustomEvent("project-updated"));
      snackbar("File removed from project");
    } catch {
      snackbar("Failed to remove file from project");
    }
  }

  const [detailEditErrors, setDetailEditErrors] = useState<Record<string, string[]> | null>(null);

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!project || editing) return;
    const name = sanitizeInput(editName);
    const desc = sanitizeInput(editDesc, true);
    if (!name) return;

    setEditing(true);
    setDetailEditErrors(null);
    const res = await store.updateProject(project.id, name, desc || undefined);
    setEditing(false);

    if (res.ok && res.project) {
      setProject((prev) =>
        prev ? { ...prev, name: res.project!.name, description: res.project!.description } : prev,
      );
      setEditModalOpen(false);
      setDetailEditErrors(null);
      snackbar("Project details updated");
    } else {
      if (res.errors) {
        setDetailEditErrors(res.errors);
      }
      snackbar(res.message || "Failed to update project");
    }
  }

  const files = project?.files || [];

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.courseCode) set.add(f.courseCode);
    }
    return Array.from(set);
  }, [files]);

  const bookmarks = store.bookmarks.status === "loaded" ? store.bookmarks.data : [];
  const bookmarkedIds = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);

  // Color for the hero card top accent
  const bannerColor = useMemo(() => {
    if (!project) return SP_PROJECT_COLORS[0];
    const seed = (project.id || project.name || "sp")
      .split("")
      .reduce((acc, c) => acc + c.charCodeAt(0), 0);
    return SP_PROJECT_COLORS[Math.abs(seed) % SP_PROJECT_COLORS.length];
  }, [project]);

  if (loading && !project) {
    return <ProjectDetailPageSkeleton />;
  }

  if (error || !project) {
    return (
      <div className="sp-page sp-project-detail-page">
        <PageHead title="Project Error" />
        <ConnectivityAwareFailureView
          onRetry={() => void loadProject()}
          onlineErrorBuilder={() => (
            <div className="sp-failure-view">
              <p>Could not load project: {error}</p>
              <button type="button" className="sp-text-btn" onClick={() => void loadProject()}>
                Retry
              </button>
            </div>
          )}
        />
      </div>
    );
  }

  return (
    <>
      <div className="sp-page sp-project-detail-page">
        <PageHead
          title={project.name}
          action={
            <div className="sp-project-detail-actions">
              <button
                type="button"
                className="sp-btn-secondary sp-head-action-btn"
                onClick={() => setShareModalOpen(true)}
              >
                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                <span>{project.isPublic ? "Share Link" : "Share"}</span>
              </button>
              <button
                type="button"
                className="sp-btn-secondary sp-head-action-btn"
                onClick={() => setEditModalOpen(true)}
                aria-label="Edit project details"
              >
                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                <span>Edit</span>
              </button>
            </div>
          }
        />

        {/* Project Meta Description if present */}
        {project.description && (
          <div className="sp-project-meta-card">
            <p className="sp-project-desc-text">{project.description}</p>
          </div>
        )}

        {/* Files Section matching FileTabs + Multi-select Types + Course Dropdown */}
        <ProjectFilesSection
          projectName={project.name}
          files={files}
          bookmarkedIds={bookmarkedIds}
          bookmarkReady={store.bookmarks.status === "loaded"}
          onRemoveFromProject={handleRemoveFile}
          isReadOnly={false}
        />
      </div>

      {/* Share Modal */}
      {shareModalOpen && (
        <ShareProjectModal
          project={project}
          onClose={() => setShareModalOpen(false)}
          onUpdate={(updated) => {
            setProject(updated);
            void store.getProjects(true);
          }}
        />
      )}

      {/* Edit Details Modal */}
      {editModalOpen && (
        <div className="sp-sheet-scrim sp-modal-scrim" onClick={() => setEditModalOpen(false)}>
          <div className="sp-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="sp-dialog-header">
              <h3>Edit Project</h3>
              <button
                type="button"
                className="sp-close-btn"
                onClick={() => setEditModalOpen(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <form onSubmit={(e) => void handleEditSubmit(e)} className="sp-dialog-form">
              <div className="sp-form-group">
                <label htmlFor="detail-project-name">Project Title *</label>
                <input
                  id="detail-project-name"
                  type="text"
                  className="sp-input"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (detailEditErrors) setDetailEditErrors(null);
                  }}
                  maxLength={60}
                  required
                  autoFocus
                />
                {detailEditErrors?.name && (
                  <div className="sp-field-error">{detailEditErrors.name.join(", ")}</div>
                )}
              </div>
              <div className="sp-form-group">
                <label htmlFor="detail-project-desc">Description</label>
                <textarea
                  id="detail-project-desc"
                  className="sp-input sp-textarea"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  maxLength={255}
                />
              </div>
              <div className="sp-dialog-actions">
                <button
                  type="button"
                  className="sp-btn-secondary"
                  onClick={() => setEditModalOpen(false)}
                  disabled={editing}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sp-btn-primary"
                  disabled={editing || !editName.trim()}
                >
                  {editing ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 3. SharedProjectPage (Public Read-Only View)
// ---------------------------------------------------------------------------

export function SharedProjectPage({ token }: { token: string }) {
  const [project, setProject] = useState<SPProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShared = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await remoteDataSource.fetchSharedProject(token);
      setProject(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadShared();
  }, [loadShared]);

  const files = project?.files || [];

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.courseCode) set.add(f.courseCode);
    }
    return Array.from(set);
  }, [files]);

  if (loading) {
    return <SharedProjectPageSkeleton />;
  }

  if (error || !project) {
    return (
      <div className="sp-page sp-shared-project-page">
        <div className="sp-projects-empty-state">
          <div className="sp-empty-folder-art">🔒</div>
          <h3 className="sp-empty-title">Project not found or private</h3>
          <p className="sp-empty-desc">
            This shared link may have been revoked by the owner, or the URL might be incorrect.
          </p>
          <a href="/" className="sp-btn-primary">
            Go to StudyPortal Home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="sp-page sp-shared-project-page">
      {/* Shared Collection Banner */}
      <div className="sp-shared-banner">
        <div className="sp-shared-banner-icon">
          <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#20284C" strokeWidth={2}>
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
        </div>
        <div className="sp-shared-banner-info">
          <span className="sp-shared-pill">Shared Project (Read-Only)</span>
          <h1 className="sp-shared-title">{project.name}</h1>
          {project.description && (
            <p className="sp-shared-desc">{project.description}</p>
          )}
        </div>
      </div>

      {/* Files Section matching FileTabs + Multi-select Types + Course Dropdown */}
      <ProjectFilesSection
        projectName={project.name}
        files={files}
        bookmarkedIds={new Set()}
        bookmarkReady={false}
        isReadOnly={true}
      />
    </div>
  );
}
