/// Port of home_page.dart and the four see-all pages, laid out as website
/// pages: greeting strip with quick actions, section cards with header-row
/// links, breadcrumbled see-all pages.
import { useEffect } from "react";
import { useStore } from "../store/store";
import {
  PinnedSection,
  RecentSection,
  BookmarkedSection,
  DownloadedSection,
  ProjectsHomeSection,
} from "../components/HomeSections";
import { SeeAllPinnedSkeleton, SeeAllFilesSkeleton } from "../components/Loader";
import {
  ConnectivityAwareFailureView,
} from "../components/ConnectivityAwareFailureView";
import { ScrollSection } from "../components/ScrollSection";
import { CourseCard } from "../components/Cards";
import { FileTabs } from "../components/FileTabs";
import { FileTile } from "../components/FileTile";
import { ErrorOutlineIcon } from "../components/icons";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { GlobalSearch } from "../components/nav/GlobalSearch";

/** Inner-page heading: back button + optional context subtitle + page title.
 *  Replaces redundant, broken breadcrumbs with a clean, accessible page header. */
export function PageHead({
  title,
  subtitle,
  trail,
  action,
  onBack,
  hideBackOnWeb,
  hideBack,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trail?: string[];
  action?: React.ReactNode;
  onBack?: () => void;
  hideBackOnWeb?: boolean;
  hideBack?: boolean;
}) {
  const nav = useDestinationNav();
  const handleBack = onBack ?? nav.pop;
  const sub = subtitle ?? (trail && trail.length > 1 ? trail[0] : undefined);

  return (
    <div className={`sp-pagehead-bar${hideBackOnWeb ? " sp-hide-back-on-web" : ""}${hideBack ? " sp-no-back" : ""}`}>
      {!hideBack && (
        <button
          type="button"
          className="sp-back-btn"
          onClick={handleBack}
          aria-label="Go back"
        >
          <svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
        </button>
      )}
      <div className="sp-pagehead-content">
        {sub && <span className="sp-pagehead-subtitle">{sub}</span>}
        <h1 className="sp-page-title">{title}</h1>
      </div>
      {action != null && <div className="sp-pagehead-action">{action}</div>}
    </div>
  );
}

/** Shared AppBar: back chevron + bold title (kept for pushed form pages). */
export function AppBar({
  title,
  onBack,
  action,
}: {
  title: React.ReactNode;
  onBack?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <header className="sp-appbar">
      {onBack != null && (
        <button className="sp-appbar-back" onClick={onBack} aria-label="Back">
          <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
          </svg>
        </button>
      )}
      <span className="sp-appbar-title w600">{title}</span>
      {action}
    </header>
  );
}

export function HomePage() {
  const store = useStore();
  const nav = useDestinationNav();

  const { getPins, getBookmarks, getRecentFiles, getDownloads, getProjects } = store;
  useEffect(() => {
    void getPins();
    void getBookmarks();
    void getRecentFiles();
    void getDownloads();
    void getProjects();
  }, [getPins, getBookmarks, getRecentFiles, getDownloads, getProjects]);

  const { recentFiles, bookmarks, downloads } = store;

  const user = store.user.status === "loaded" ? store.user.data : null;
  const firstName = user != null ? user.name.split(" ")[0] : null;

  return (
    <div className="sp-page sp-home-page">
      <div className="sp-page-header sp-home-head">
        <div className="sp-page-title sp-mobile-title">Home</div>
        <div className="sp-page-title sp-desktop-title">
          {firstName != null ? `Good to see you, ${firstName}` : "Home"}
        </div>
        <div className="sp-page-subtitle">
          Your pinned courses and study material at one place.
        </div>
      </div>

      <div className="sp-mobile-global-search">
        <GlobalSearch placeholder="Search departments, courses or your files..." />
      </div>

      <PinnedSection onTap={() => nav.push({ type: "seeAllPinned" })} />
      <div style={{ height: 24 }} />
      <ProjectsHomeSection onSeeAll={() => nav.push({ type: "projects" })} />
      <div style={{ height: 24 }} />
      <RecentSection
        state={recentFiles}
        onRetry={() => void getRecentFiles()}
        bookmarks={bookmarks}
        onSeeAll={() => nav.push({ type: "seeAllRecent" })}
      />
      <div style={{ height: 24 }} />
      <BookmarkedSection
        state={bookmarks}
        onRetry={() => void getBookmarks()}
        onSeeAll={() => nav.push({ type: "seeAllBookmarked" })}
      />
      <div style={{ height: 24 }} />
      <DownloadedSection
        state={downloads}
        onRetry={() => void getDownloads()}
        bookmarks={bookmarks}
        onSeeAll={() => nav.push({ type: "seeAllDownloaded" })}
      />
      <div style={{ height: 12 }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// See-all pages
// ---------------------------------------------------------------------------

function FailurePage({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  const nav = useDestinationNav();
  return (
    <>
      <PageHead title={title} />
      <div className="sp-page" style={{ paddingTop: 0 }}>
        <ConnectivityAwareFailureView
          onRetry={onRetry}
          onlineErrorBuilder={() => (
            <div className="sp-failure-view">
              <div className="column">
                <ErrorOutlineIcon size={64} className="err-icon" />
                <h3>Error loading {title.toLowerCase()}</h3>
                <p>{message}</p>
              </div>
            </div>
          )}
        />
      </div>
    </>
  );
}

import { useBranchSuggestedCourses } from "../services/branchSuggestions";

export function SeeAllPinnedPage() {
  const store = useStore();
  const nav = useDestinationNav();
  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { pins, user } = store;
  const userEmail = user.status === "loaded" ? user.data.email : null;
  const shouldSuggest = pins.status === "loaded" && pins.data.length === 0;
  const { suggestedCourses } = useBranchSuggestedCourses(userEmail, shouldSuggest);

  if (pins.status === "failure")
    return (
      <FailurePage
        title="Pinned"
        message={pins.message}
        onRetry={() => void store.getPins()}
      />
    );
  if (pins.status !== "loaded") return <SeeAllPinnedSkeleton />;

  return (
    <div className="sp-page">
      <PageHead title="Pinned courses" trail={["Pinned"]} />
      {pins.data.length === 0 ? (
        suggestedCourses.length > 0 ? (
          <div className="sp-box" style={{ margin: "20px 0", padding: "20px 16px" }}>
            <div className="sp-pinned-suggestions-head" style={{ marginBottom: 16 }}>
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
            <ScrollSection scroll maxHeight={null}>
              {suggestedCourses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  pinned={false}
                />
              ))}
            </ScrollSection>
          </div>
        ) : (
          <div className="sp-box sp-section-empty-clean sp-pinned-empty" style={{ margin: "20px auto", maxWidth: 540 }}>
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
        <ScrollSection scroll maxHeight={null}>
          {pins.data.map((course) => (
            <CourseCard key={course.id} course={course} pinned={true} />
          ))}
        </ScrollSection>
      )}
      <div style={{ height: 24 }} />
    </div>
  );
}

export function SeeAllRecentPage() {
  const store = useStore();
  const { recentFiles, bookmarks } = store;
  const { getRecentFiles, getBookmarks } = store;
  useEffect(() => {
    void getRecentFiles();
    void getBookmarks();
  }, [getRecentFiles, getBookmarks]);

  if (recentFiles.status === "failure")
    return (
      <FailurePage
        title="Recent"
        message={recentFiles.message}
        onRetry={() => void store.getRecentFiles()}
      />
    );
  if (recentFiles.status !== "loaded") return <SeeAllFilesSkeleton title="Recent files" subtitle="Recent" />;

  const bookmarkedIds = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );

  return (
    <div className="sp-page">
      <PageHead title="Recent files" trail={["Recent"]} />
      <HistoryBookmarksNotice state={bookmarks} onRetry={getBookmarks} />
      <FileTabs
        screen="your recent files"
        allFiles={recentFiles.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={bookmarkedIds.has(file.id)} bookmarkReady={bookmarks.status === "loaded"} showCourse={true} />
        )}
      />
    </div>
  );
}

export function SeeAllBookmarkedPage() {
  const store = useStore();
  useEffect(() => {
    void store.getBookmarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { bookmarks } = store;

  if (bookmarks.status === "failure")
    return (
      <FailurePage
        title="Bookmarked"
        message={bookmarks.message}
        onRetry={() => void store.getBookmarks()}
      />
    );
  if (bookmarks.status !== "loaded") return <SeeAllFilesSkeleton title="Bookmarked files" subtitle="Bookmarked" />;

  return (
    <div className="sp-page">
      <PageHead title="Bookmarked files" trail={["Bookmarked"]} />
      <FileTabs
        screen="your bookmarks"
        allFiles={bookmarks.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={true} showCourse={true} />
        )}
      />
    </div>
  );
}

export function SeeAllDownloadedPage() {
  const store = useStore();
  const { downloads, bookmarks } = store;
  const { getDownloads, getBookmarks } = store;
  useEffect(() => {
    void getDownloads();
    void getBookmarks();
  }, [getDownloads, getBookmarks]);

  if (downloads.status === "failure")
    return (
      <FailurePage
        title="Downloaded"
        message={downloads.message}
        onRetry={() => void store.getDownloads()}
      />
    );
  if (downloads.status !== "loaded") return <SeeAllFilesSkeleton title="Downloaded files" subtitle="Downloaded" />;

  const bookmarkedIds = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );

  return (
    <div className="sp-page">
      <PageHead title="Downloaded files" trail={["Downloaded"]} />
      <HistoryBookmarksNotice state={bookmarks} onRetry={getBookmarks} />
      <FileTabs
        screen="your downloads"
        allFiles={downloads.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={bookmarkedIds.has(file.id)} bookmarkReady={bookmarks.status === "loaded"} showCourse={true} />
        )}
      />
    </div>
  );
}

function HistoryBookmarksNotice({ state, onRetry }: {
  state: ReturnType<typeof useStore>["bookmarks"]; onRetry: () => Promise<void>;
}) {
  if (state.status !== "failure") return null;
  return <div role="status">Bookmarks unavailable. <button type="button" className="sp-text-btn" onClick={() => void onRetry()}>Retry bookmarks</button></div>;
}
