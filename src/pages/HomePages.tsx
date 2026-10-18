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
} from "../components/HomeSections";
import { Loader } from "../components/Loader";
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
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trail?: string[];
  action?: React.ReactNode;
  onBack?: () => void;
}) {
  const nav = useDestinationNav();
  const handleBack = onBack ?? nav.pop;
  const sub = subtitle ?? (trail && trail.length > 1 ? trail[0] : undefined);

  return (
    <div className="sp-pagehead-bar">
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

  useEffect(() => {
    void store.getPins();
    void store.getBookmarks();
    void store.getRecentFiles();
    void store.getDownloads();
    // initState semantics: run once per page mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { pins, recentFiles, bookmarks, downloads } = store;

  if (
    pins.status === "failure" ||
    recentFiles.status === "failure" ||
    bookmarks.status === "failure"
  ) {
    return (
      <div className="sp-page">
        <ConnectivityAwareFailureView
          onRetry={() => {
            void store.getPins();
            void store.getBookmarks();
            void store.getRecentFiles();
            void store.getDownloads();
          }}
          onlineErrorBuilder={() => (
            <div style={{ padding: 16 }}>
              <ErrorOutlineIcon size={48} style={{ color: "red" }} />
              <div style={{ marginTop: 16 }}>
                {pins.status === "failure" && `Pins Error: ${pins.message}`}
              </div>
              <div>
                {recentFiles.status === "failure" &&
                  `Recent Files Error: ${recentFiles.message}`}
              </div>
              <div>
                {bookmarks.status === "failure" &&
                  `Bookmarks Error: ${bookmarks.message}`}
              </div>
            </div>
          )}
        />
      </div>
    );
  }

  if (
    pins.status === "initial" ||
    pins.status === "loading" ||
    recentFiles.status === "initial" ||
    recentFiles.status === "loading" ||
    bookmarks.status === "initial" ||
    bookmarks.status === "loading"
  ) {
    return (
      <div className="sp-page">
        <Loader />
      </div>
    );
  }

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
        <GlobalSearch placeholder="Search departments, courses or files..." />
      </div>

      <PinnedSection onTap={() => nav.push({ type: "seeAllPinned" })} />
      <div style={{ height: 24 }} />
      <RecentSection
        state={recentFiles}
        bookmarks={bookmarks}
        onSeeAll={() => nav.push({ type: "seeAllRecent" })}
      />
      <div style={{ height: 24 }} />
      <BookmarkedSection
        state={bookmarks}
        onSeeAll={() => nav.push({ type: "seeAllBookmarked" })}
      />
      <div style={{ height: 24 }} />
      <DownloadedSection
        state={downloads}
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

export function SeeAllPinnedPage() {
  const store = useStore();
  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { pins } = store;

  if (pins.status === "failure")
    return (
      <FailurePage
        title="Pinned"
        message={pins.message}
        onRetry={() => void store.getPins()}
      />
    );
  if (pins.status !== "loaded") return <Loader />;

  return (
    <div className="sp-page">
      <PageHead title="Pinned courses" trail={["Pinned"]} />
      <ScrollSection scroll maxHeight={null}>
        {pins.data.map((course) => (
          <CourseCard key={course.id} course={course} pinned={true} />
        ))}
      </ScrollSection>
      <div style={{ height: 24 }} />
    </div>
  );
}

export function SeeAllRecentPage() {
  const store = useStore();
  const { recentFiles, bookmarks } = store;

  if (recentFiles.status === "failure")
    return (
      <FailurePage
        title="Recent"
        message={recentFiles.message}
        onRetry={() => void store.getRecentFiles()}
      />
    );
  if (bookmarks.status === "initial" || bookmarks.status === "loading")
    return <Loader />;
  if (recentFiles.status !== "loaded") return <Loader />;

  const bookmarkedIds = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );

  return (
    <div className="sp-page">
      <PageHead title="Recent files" trail={["Recent"]} />
      <FileTabs
        screen="your recent files"
        allFiles={recentFiles.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={bookmarkedIds.has(file.id)} courseOnTop={true} />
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
  if (bookmarks.status !== "loaded") return <Loader />;

  return (
    <div className="sp-page">
      <PageHead title="Bookmarked files" trail={["Bookmarked"]} />
      <FileTabs
        screen="your bookmarks"
        allFiles={bookmarks.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={true} courseOnTop={true} />
        )}
      />
    </div>
  );
}

export function SeeAllDownloadedPage() {
  const store = useStore();
  const { downloads, bookmarks } = store;

  if (downloads.status === "failure")
    return (
      <FailurePage
        title="Downloaded"
        message={downloads.message}
        onRetry={() => void store.getDownloads()}
      />
    );
  if (
    downloads.status !== "loaded" ||
    bookmarks.status === "initial" ||
    bookmarks.status === "loading"
  )
    return <Loader />;

  const bookmarkedIds = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );

  return (
    <div className="sp-page">
      <PageHead title="Downloaded files" trail={["Downloaded"]} />
      <FileTabs
        screen="your downloads"
        allFiles={downloads.data}
        buildTile={(file) => (
          <FileTile file={file} isBookmarked={bookmarkedIds.has(file.id)} courseOnTop={true} />
        )}
      />
    </div>
  );
}
