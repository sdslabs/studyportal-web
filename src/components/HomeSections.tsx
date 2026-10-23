/// Ports of pinned_section.dart, recent_section.dart, bookmarked_section.dart
/// and downloaded_section.dart — the white section cards on the Home page.
import type { Course, SPFile } from "../types";
import { useStore, type Loadable } from "../store/store";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { Loader } from "./Loader";
import { MoreInfoButton, RightCaret } from "./MoreInfoButton";
import { CourseCard } from "./Cards";
import { FileTile } from "./FileTile";
import { ErrorOutlineIcon } from "./icons";

function SectionHeader({
  icon,
  title,
}: {
  icon: string;
  title: string;
}) {
  return (
    <div className="sp-section-header">
      <img src={icon} alt="" />
      <span>{title}</span>
    </div>
  );
}

function SeeAllAction({ onSeeAll }: { onSeeAll?: () => void }) {
  if (!onSeeAll) return null;
  return (
    <div className="sp-section-foot-action">
      <button type="button" className="sp-see-all-link" onClick={onSeeAll}>
        <span>See all</span>
        <RightCaret box={12} />
      </button>
    </div>
  );
}

import { useBranchSuggestedCourses } from "../services/branchSuggestions";

export function PinnedSection({ onTap }: { onTap: () => void }) {
  const { pins, getPins, user } = useStore();
  const nav = useDestinationNav();
  const userEmail = user.status === "loaded" ? user.data.email : null;
  const shouldSuggest = pins.status === "loaded" && pins.data.length === 0;
  const { suggestedCourses } = useBranchSuggestedCourses(userEmail, shouldSuggest);

  return (
    <div className="sp-box">
      <SectionHeader icon="/svgs/pin_inactive_black.svg" title="Pinned" />
      <div style={{ height: 16 }} />
      {(pins.status === "loading" || pins.status === "initial") && (
        <div className="sp-file-section-loading" style={{ height: 160 }}>
          <Loader />
        </div>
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
              <div className="sp-pinned-strip" style={{ marginTop: 10 }}>
                {suggestedCourses.map((course: Course) => (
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
          <div className="sp-pinned-strip">
            {pins.data.map((course: Course) => (
              <CourseCard key={course.id} course={course} pinned={true} />
            ))}
          </div>
        ))}
      <SeeAllAction onSeeAll={onTap} />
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
 * tiles (two columns on wide screens), then the footer's See-all. */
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
    return (
      <div className="sp-file-section-body sp-file-section-loading" style={{ height: 160 }}>
        <Loader />
      </div>
    );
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
    <div className="sp-box">
      <SectionHeader icon="/svgs/hourglass.svg" title="Recent" />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Recent Files"
        failureTitle="Error loading recent files"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={ids.has(file.id)}
              bookmarkReady={bookmarks.status === "loaded"}
              courseOnTop={true}
            />
          ))
        }
      />
      <SeeAllAction onSeeAll={onSeeAll} />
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
    <div className="sp-box">
      <SectionHeader icon="/svgs/bookmarked_icon.svg" title="Bookmarked" />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Bookmarks Yet"
        failureTitle="Unable to load bookmarks"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={true}
              courseOnTop={true}
            />
          ))
        }
      />
      <SeeAllAction onSeeAll={onSeeAll} />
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
    <div className="sp-box">
      <SectionHeader icon="/svgs/downloaded_icon.svg" title="Downloaded" />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No Downloads Yet"
        failureTitle="Error loading downloads"
        onRetry={onRetry}
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={ids.has(file.id)}
              bookmarkReady={bookmarks.status === "loaded"}
              courseOnTop={true}
            />
          ))
        }
      />
      <SeeAllAction onSeeAll={onSeeAll} />
    </div>
  );
}
