import { CreateProjectModal } from "./CreateProjectModal";
/// Ports of pinned_section.dart, recent_section.dart, bookmarked_section.dart
/// and downloaded_section.dart — the white section cards on the Home page.
import { useState, useEffect, useRef } from "react";
import type { Course, SPFile, SPProject } from "../types";
import { useStore, type Loadable } from "../store/store";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { useSPSnackbar } from "../services/snackbar";
import { PinnedGridSkeleton, FileSectionSkeleton, ProjectsHomeSkeleton } from "./Loader";
import { CourseCard } from "./Cards";
import { FileTile } from "./FileTile";
import { ProjectCard } from "./ProjectCard";
import { ShareProjectModal } from "./ShareProjectModal";
import { DeleteProjectModal } from "./DeleteProjectModal";
import { ErrorOutlineIcon } from "./icons";
import { RightCaret } from "./MoreInfoButton";
import { sanitizeInput } from "../utils/sanitize";
import { useBranchSuggestedCourses } from "../services/branchSuggestions";

/**
 * Dynamically computes how many card columns fit in the container's width
 * matching CSS Grid `repeat(auto-fill, minmax(160px, 1fr))` with `gap: 16px`.
 */
export function useResponsiveColumns(minCardWidth = 160, gap = 16, defaultCount = 4) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(defaultCount);

  useEffect(() => {
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const width = el.clientWidth;
      if (!width) return;

      // On mobile (< 720px), a single row fits exactly 2 cards in the 2-column grid
      if (width < 720) {
        setCols((prev) => (prev !== 2 ? 2 : prev));
        return;
      }

      const style = window.getComputedStyle(el);
      const padLeft = parseFloat(style.paddingLeft) || 0;
      const padRight = parseFloat(style.paddingRight) || 0;
      const innerW = width - padLeft - padRight;
      if (innerW <= 0) return;

      // Repeat auto-fill formula: floor((availableWidth + gap) / (minWidth + gap))
      const count = Math.max(1, Math.floor((innerW + gap) / (minCardWidth + gap)));
      setCols((prev) => (prev !== count ? count : prev));
    };

    update();

    const el = containerRef.current;
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && el) {
      ro = new ResizeObserver(() => {
        update();
      });
      ro.observe(el);
    }
    window.addEventListener("resize", update);

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [minCardWidth, gap]);

  return { containerRef, cols };
}

function SectionHeader({
  icon,
  title,
  onSeeAll,
}: {
  icon: string;
  title: string;
  onSeeAll?: () => void;
}) {
  return (
    <div className="sp-section-header-row">
      <div className="sp-section-header">
        <img src={icon} alt="" />
        <span>{title}</span>
      </div>
      <SeeAllAction onSeeAll={onSeeAll} />
    </div>
  );
}

function SeeAllAction({ onSeeAll }: { onSeeAll?: () => void }) {
  if (!onSeeAll) return null;
  return (
    <button type="button" className="sp-see-all-link" onClick={onSeeAll}>
      <span>See all</span>
      <RightCaret box={12} />
    </button>
  );
}

export function PinnedSection({ onTap }: { onTap: () => void }) {
  const { pins, getPins, user } = useStore();
  const nav = useDestinationNav();
  const userEmail = user.status === "loaded" ? user.data.email : null;
  const shouldSuggest = pins.status === "loaded" && pins.data.length === 0;
  const { suggestedCourses } = useBranchSuggestedCourses(userEmail, shouldSuggest);
  const { containerRef, cols } = useResponsiveColumns(160, 16, 4);

  return (
    <div ref={containerRef} className="sp-box sp-pinned-section-box">
      <SectionHeader icon="/svgs/pin_inactive_black.svg" title="Pinned" onSeeAll={onTap} />
      <div style={{ height: 16 }} />
      {(pins.status === "loading" || pins.status === "initial") && (
        <PinnedGridSkeleton count={cols} />
      )}
      {pins.status === "failure" && (
        <div className="sp-pin-error">
          <ErrorOutlineIcon size={32} style={{ color: "red" }} />
          <div className="err-title">Unable to load pins</div>
          <div className="err-sub">
            {pins.message}
          </div>
          <button type="button" className="sp-text-btn" onClick={() => void getPins()}>Retry pinned courses</button>
        </div>
      )}
      {pins.status === "loaded" &&
        (pins.data.length === 0 ? (
          suggestedCourses.length > 0 ? (
            <div className="sp-pinned-suggestions-wrap">
              <div className="sp-pinned-suggestions-head">
                <span className="sp-pinned-suggestions-sub">
                  Suggested for you
                </span>
                <button
                  type="button"
                  className="sp-pinned-explore-btn"
                  onClick={() => nav.switchTab(1)}
                >
                  <span>Explore all</span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <polyline points="14 6 20 12 14 18" />
                  </svg>
                </button>
              </div>
              <div className="sp-pinned-grid sp-pinned-strip" style={{ marginTop: 10 }}>
                {suggestedCourses.slice(0, cols).map((course: Course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    pinned={false}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="sp-section-empty-clean sp-pinned-empty">
              <span className="sp-pinned-empty-title">No Pinned Courses</span>
              <button
                type="button"
                className="sp-pinned-explore-btn"
                onClick={() => nav.switchTab(1)}
              >
                <span>Explore courses</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <polyline points="14 6 20 12 14 18" />
                </svg>
              </button>
            </div>
          )
        ) : (
          <div className="sp-pinned-grid sp-pinned-strip">
            {pins.data.slice(0, cols).map((course: Course) => (
              <CourseCard key={course.id} course={course} pinned={true} />
            ))}
          </div>
        ))}
    </div>
  );
}

interface ListSectionProps {
  state: Loadable<SPFile[]>;
  emptyText: string;
  emptyHint?: string;
  failureTitle: string;
  onRetry?: () => void;
}

/** Shared body of Recent / Bookmarked / Downloaded sections: up to six file
 * tiles (two columns on wide screens). */
function FileListBody({
  state,
  emptyText,
  emptyHint,
  failureTitle,
  onRetry,
  renderTiles,
}: ListSectionProps & {
  renderTiles: (files: SPFile[]) => React.ReactNode;
}) {
  if (state.status === "loading" || state.status === "initial")
    return <FileSectionSkeleton count={4} />;
  if (state.status === "failure")
    return (
      <div className="sp-file-section-body sp-pin-error" style={{ marginTop: 0 }}>
        <ErrorOutlineIcon size={32} style={{ color: "red" }} />
        <div className="err-title">{failureTitle}</div>
        <div className="err-sub">{state.message}</div>
        {onRetry && <button type="button" className="sp-text-btn" onClick={onRetry}>Retry {failureTitle.toLowerCase().replace(/^(error loading|unable to load) /, "")}</button>}
      </div>
    );

  const files = state.data.slice(0, Math.min(6, state.data.length));
  if (files.length === 0)
    return (
      <div className="sp-file-section-body sp-section-empty-clean">
        <span>{emptyText}</span>
      </div>
    );

  return <div className="sp-file-section-body sp-file-grid cols-2">{renderTiles(files)}</div>;
}

export function RecentSection({
  state,
  bookmarks,
  onSeeAll,
  onRetry,
}: {
  state: Loadable<SPFile[]>;
  bookmarks: Loadable<SPFile[]>;
  onSeeAll: () => void;
  onRetry?: () => void;
}) {
  const ids = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );
  return (
    <div className="sp-box sp-home-file-section">
      <SectionHeader icon="/svgs/hourglass.svg" title="Recent" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Recent Files"
        failureTitle="Error loading recent files"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <div key={`${file.id}-${file.name}`} className="sp-file-item-wrap">
              <FileTile
                file={file}
                isBookmarked={ids.has(file.id)}
                bookmarkReady={bookmarks.status === "loaded"}
                showCourse={true}
              />
            </div>
          ))
        }
      />
    </div>
  );
}

export function BookmarkedSection({
  state,
  onSeeAll,
  onRetry,
}: {
  state: Loadable<SPFile[]>;
  onSeeAll: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="sp-box sp-home-file-section">
      <SectionHeader icon="/svgs/bookmarked_icon.svg" title="Bookmarked" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Bookmarks Yet"
        failureTitle="Unable to load bookmarks"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <div key={`${file.id}-${file.name}`} className="sp-file-item-wrap">
              <FileTile
                file={file}
                isBookmarked={true}
                showCourse={true}
              />
            </div>
          ))
        }
      />
    </div>
  );
}

export function DownloadedSection({
  state,
  bookmarks,
  onSeeAll,
  onRetry,
}: {
  state: Loadable<SPFile[]>;
  bookmarks: Loadable<SPFile[]>;
  onSeeAll: () => void;
  onRetry?: () => void;
}) {
  const ids = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );
  return (
    <div className="sp-box sp-home-file-section">
      <SectionHeader icon="/svgs/downloaded_icon.svg" title="Downloaded" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Downloads Yet"
        failureTitle="Error loading downloads"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <div key={`${file.id}-${file.name}`} className="sp-file-item-wrap">
              <FileTile
                file={file}
                isBookmarked={ids.has(file.id)}
                bookmarkReady={bookmarks.status === "loaded"}
                showCourse={true}
              />
            </div>
          ))
        }
      />
    </div>
  );
}

export function ProjectsHomeSection({
  onSeeAll,
}: {
  onSeeAll?: () => void;
}) {
  const store = useStore();
  const { projects, getProjects } = store;
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();
  const { containerRef, cols } = useResponsiveColumns(160, 16, 4);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [shareProject, setShareProject] = useState<SPProject | null>(null);
  const [editProject, setEditProject] = useState<SPProject | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<SPProject | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editErrors, setEditErrors] = useState<Record<string, string[]> | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (projects.status === "initial") {
      void getProjects();
    }
  }, [projects.status, getProjects]);

  useEffect(() => {
    const handleUpdate = () => {
      void getProjects(true);
    };
    window.addEventListener("project-updated", handleUpdate);
    return () => window.removeEventListener("project-updated", handleUpdate);
  }, [getProjects]);

  const projectList = projects.status === "loaded" ? projects.data : [];

  async function handleEditSubmit(e: React.FormEvent) {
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
      setEditProject(null);
      setEditErrors(null);
      snackbar("Project updated");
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
    const res = await store.deleteProject(deleteConfirm.id);
    setDeleting(false);

    if (res.ok) {
      snackbar(`Deleted "${deleteConfirm.name}"`);
      setDeleteConfirm(null);
    } else {
      snackbar(res.message || "Failed to delete project");
    }
  }

  return (
    <div ref={containerRef} className="sp-box sp-projects-home-section">
      <SectionHeader
        icon="/svgs/projects_icon_inactive.svg"
        title="Projects & Collections"
        onSeeAll={projects.status !== "loading" && projects.status !== "failure"
          ? onSeeAll ?? (() => nav.push({ type: "projects" }))
          : undefined}
      />
      <div style={{ height: 16 }} />

      {projects.status === "loading" && projectList.length === 0 ? (
        <ProjectsHomeSkeleton count={cols} />
      ) : projectList.length === 0 ? (
        <div className="sp-projects-home-empty">
          <p>Organize study materials for your mid-terms, exams, or courses in custom project collections.</p>
          <button
            type="button"
            className="sp-btn-secondary sp-btn-sm"
            onClick={() => setCreateModalOpen(true)}
          >
            + Create a project
          </button>
        </div>
      ) : (
        <div className="sp-projects-home-grid">
          {projectList.slice(0, cols).map((p, index) => (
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
      )}

      {createModalOpen && (
        <CreateProjectModal
          onClose={() => setCreateModalOpen(false)}
          onCreated={(project) => nav.push({ type: "projectDetail", projectId: project.id })}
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

      {/* Edit Details Modal */}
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
            <form onSubmit={(e) => void handleEditSubmit(e)} className="sp-dialog-form">
              <div className="sp-form-group">
                <label htmlFor="home-edit-project-name">
                  Project Title <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  id="home-edit-project-name"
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
                <label htmlFor="home-edit-project-desc">Description</label>
                <textarea
                  id="home-edit-project-desc"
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
    </div>
  );
}

