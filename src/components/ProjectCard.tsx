import { PROJECT_SHARING_ENABLED } from "../featureFlags";
import { cardBackground } from "../theme/cardPalette";
import { useState, useMemo, useRef } from "react";
import type { SPProject } from "../types";
import { SPopupMenu } from "./FileTile";

/**
 * Project card colors aligned strictly with the StudyPortal / Flutter theme:
 * 0: Royal Navy #20284C
 * 1: Light Blue #3270E4
 * 2: Red #CF4141
 * 3: Green #0D891B
 */
export const SP_PROJECT_COLORS = [
  "#20284C", // Royal Navy
  "#3270E4", // Light Blue
  "#CF4141", // Red
  "#0D891B", // Green
];

export function ProjectCard({
  project,
  onClick,
  onShare,
  onEdit,
  onDelete,
  colorIndex,
}: {
  project: SPProject;
  onClick: () => void;
  onShare?: (project: SPProject) => void;
  onEdit?: (project: SPProject) => void;
  onDelete?: (project: SPProject) => void;
  colorIndex?: number;
}) {
  const sharingAvailable = PROJECT_SHARING_ENABLED && Boolean(onShare);
  const [menuOpen, setMenuOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  // Deterministic vibrant color for the card header wave banner strictly from theme
  const bannerColor = useMemo(() => {
    if (colorIndex !== undefined) {
      return SP_PROJECT_COLORS[colorIndex % SP_PROJECT_COLORS.length];
    }
    const seed = (project.id || project.name || "sp")
      .split("")
      .reduce((acc, c) => acc + c.charCodeAt(0), 0);
    return SP_PROJECT_COLORS[Math.abs(seed) % SP_PROJECT_COLORS.length];
  }, [colorIndex, project.id, project.name]);

  return (
    <div
      className="sp-course-card sp-project-card"
      style={{ background: cardBackground(bannerColor) }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <img
        className="sp-course-card-pattern"
        src="/svgs/card_design_white38.svg"
        alt=""
        aria-hidden="true"
      />

      {/* Top-Left Floating Frosted Glass Badge */}
      {PROJECT_SHARING_ENABLED && (project.isPublic ? (
        <span
          className="sp-component-badge sp-badge--top-left sp-project-pill-badge shared"
          title="Public read-only link active"
          aria-label="Shared link active"
        >
          <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        </span>
      ) : (
        <span
          className="sp-component-badge sp-badge--top-left sp-project-pill-badge private"
          title="Private project"
          aria-label="Private project"
        >
          <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </span>
      ))}

      {/* Titles Section matching CourseCard */}
      <div className="titles">
        <div className="code">
          <span className="code-text" title={project.name}>
            {project.name}
          </span>

          {(sharingAvailable || onEdit || onDelete) && (
            <div
              className="sp-popup-anchor"
              ref={anchorRef}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className={`sp-project-dots-btn${menuOpen ? " active" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
                onPointerUp={(e) => e.currentTarget.blur()}
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                aria-label="Project actions"
                aria-expanded={menuOpen}
                title="Options"
              >
                <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="12" cy="5" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="12" cy="19" r="2" />
                </svg>
              </button>

              {menuOpen && (
                <SPopupMenu anchorRef={anchorRef} onClose={() => setMenuOpen(false)}>
                  {sharingAvailable && onShare && (
                    <button
                      type="button"
                      className="sp-popup-item"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        onShare(project);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                      <span>Share link...</span>
                    </button>
                  )}
                  {onEdit && (
                    <button
                      type="button"
                      className="sp-popup-item"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        onEdit(project);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                      <span>Edit details</span>
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      className="sp-popup-item red"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        onDelete(project);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                      <span>Delete project</span>
                    </button>
                  )}
                </SPopupMenu>
              )}
            </div>
          )}
        </div>

        <div className="name" title={project.description?.trim() || "Project collection"}>
          {project.description?.trim() || "Project collection"}
        </div>
      </div>
    </div>
  );
}

export function NewProjectCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="sp-new-project-card"
      onClick={onClick}
      aria-label="Create new project"
    >
      <div className="sp-new-project-icon-wrap" aria-hidden="true">
        <svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          {/* Folder logo background */}
          <path
            d="M2.5 6C2.5 4.89543 3.39543 4 4.5 4H8.58579C9.11622 4 9.62493 4.21071 10 4.58579L11.4142 6H19.5C20.6046 6 21.5 6.89543 21.5 8V17C21.5 18.1046 20.6046 19 19.5 19H4.5C3.39543 19 2.5 18.1046 2.5 17V6Z"
            fill="#3270e4"
          />
          {/* Soft low-contrast plus matching the upload icon style */}
          <line x1="12" y1="10" x2="12" y2="15" stroke="#dbeafe" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="9.5" y1="12.5" x2="14.5" y2="12.5" stroke="#dbeafe" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      <span className="sp-new-project-title">Create New Project</span>
    </button>
  );
}
