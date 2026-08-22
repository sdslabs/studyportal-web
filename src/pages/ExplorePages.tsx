/// Ports of explore_page.dart, course_list_page.dart and files_list_page.dart,
/// plus the FiltersPage modal bottom sheet — laid out as website pages with
/// breadcrumb wayfinding and desktop-scale grids.
import { useEffect, useState } from "react";
import { remoteDataSource } from "../api/remoteDataSource";
import { useLoadable, useStore } from "../store/store";
import type { Course } from "../types";
import { Loader } from "../components/Loader";
import { ScrollSection } from "../components/ScrollSection";
import { BranchCard, CourseCard } from "../components/Cards";
import { FileTabs } from "../components/FileTabs";
import { FileTile } from "../components/FileTile";
import {
  ConnectivityAwareFailureView,
} from "../components/ConnectivityAwareFailureView";
import { ErrorOutlineIcon } from "../components/icons";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { PageHead } from "./HomePages";

// ---------------------------------------------------------------------------
// Explore
// ---------------------------------------------------------------------------

export function ExplorePage() {
  const branches = useLoadable(() => remoteDataSource.fetchBranches());
  const [tab, setTab] = useState(0);
  const st = branches.state;

  if (st.status === "initial" || st.status === "loading") return <Loader />;

  if (st.status === "failure")
    return (
      <div className="sp-page">
        <ConnectivityAwareFailureView
          onRetry={() => void branches.reload()}
          onlineErrorBuilder={() => (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1 }}>
              <ErrorOutlineIcon size={64} style={{ color: "red" }} />
              <h3 style={{ fontSize: 18, fontWeight: 600, margin: "16px 0 8px" }}>
                Error loading branches
              </h3>
              <p style={{ fontSize: 14, color: "#808080", textAlign: "center" }}>
                {st.message}
              </p>
            </div>
          )}
        />
      </div>
    );

  return (
    <div className="sp-page">
      <div style={{ marginBottom: 24 }}>
        <div className="sp-page-title">Explore</div>
        <div className="sp-page-subtitle">
          Browse study material department by department.
        </div>
      </div>
      <div className="sp-explore-tabs" role="tablist">
        {["Academics", "More"].map((label, i) => (
          <button
            key={label}
            role="tab"
            aria-selected={i === tab}
            className={`sp-explore-tab${i === tab ? " selected" : ""}`}
            onClick={() => setTab(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div style={{ height: 20 }} />
      {tab === 0 ? (
        <ScrollSection scroll maxHeight={null}>
          {st.data.map((branch) => (
            <BranchCard key={branch.id} branch={branch} />
          ))}
        </ScrollSection>
      ) : (
        <div className="sp-section-empty" style={{ minHeight: 200 }}>
          <span className="big">Nothing here yet</span>
          <span>Clubs, timetables and more are on the way.</span>
        </div>
      )}
      <div style={{ height: 12 }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Course list (per branch) + filters sheet
// ---------------------------------------------------------------------------

export function CourseListPage({
  branchId,
  branchName,
}: {
  branchId: number;
  branchName: string;
}) {
  const store = useStore();
  const nav = useDestinationNav();
  const courses = useLoadable(() => remoteDataSource.fetchCourses(branchId));
  const [filterYear, setFilterYear] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const st = courses.state;

  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (st.status === "initial" || st.status === "loading") return <Loader />;

  if (st.status === "failure")
    return (
      <>
        <PageHead title={branchName} trail={["Explore", branchName]} />
        <div className="sp-page" style={{ paddingTop: 0 }}>
          <ConnectivityAwareFailureView
            onRetry={() => void courses.reload()}
            onlineErrorBuilder={() => (
              <div className="sp-failure-view">
                <div className="column">
                  <ErrorOutlineIcon size={64} className="err-icon" />
                  <h3>Error loading courses</h3>
                  <p>{st.message}</p>
                </div>
              </div>
            )}
          />
        </div>
      </>
    );

  const allCourses = st.data;
  const pinnedIds = new Set(
    store.pins.status === "loaded" ? store.pins.data.map((p) => p.id) : [],
  );

  // Group by semester, then apply the year filter.
  const filteredCourses = allCourses.filter((c) => c.branchId === branchId);
  const semesterMap = new Map<number, Course[]>();
  for (const c of filteredCourses) {
    const list = semesterMap.get(c.semester) ?? [];
    list.push(c);
    semesterMap.set(c.semester, list);
  }
  const yearSemesters =
    filterYear === 0
      ? semesterMap
      : new Map(
          [...semesterMap.entries()].filter(
            ([sem]) => sem === 2 * filterYear - 1 || sem === 2 * filterYear,
          ),
        );
  const sortedSemesters = [...yearSemesters.keys()].sort((a, b) => a - b);

  return (
    <div className="sp-page">
      <PageHead title={branchName} trail={["Explore", branchName]} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: 13.5, color: "var(--sp-hint-grey)" }}>
          {filteredCourses.length} courses across {semesterMap.size} semesters
        </span>
        <button
          className={`sp-chip${filterYear !== 0 ? " selected" : ""}`}
          style={{ marginLeft: 0 }}
          onClick={() => setShowFilters(true)}
          aria-label="Filters"
        >
          <img src="/svgs/filters.svg" alt="" width={14} height={14} style={{ marginRight: 6 }} />
          {filterYear === 0 ? "All years" : `Year ${filterYear}`}
        </button>
      </div>

      {sortedSemesters.length === 0 ? (
        <div className="sp-section-empty">
          <span className="big">No courses found</span>
          <span>Try a different year filter.</span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {sortedSemesters.map((semester) => {
            const list = yearSemesters.get(semester)!;
            return (
              <section key={semester} className="sp-semester-block">
                <div className="sp-section-header">
                  <span>Semester {semester}</span>
                  <span
                    style={{
                      marginLeft: 10,
                      fontSize: 12.5,
                      fontWeight: 400,
                      color: "var(--sp-hint-grey)",
                    }}
                  >
                    {list.length} {list.length === 1 ? "course" : "courses"}
                  </span>
                  <span style={{ flex: 1 }} />
                </div>
                <div style={{ height: 16 }} />
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                    gap: 16,
                  }}
                >
                  {list.map((course) => (
                    <CourseCard
                      key={course.id}
                      course={course}
                      pinned={pinnedIds.has(course.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      <div style={{ height: 12 }} />

      {showFilters && (
        <div className="sp-sheet-scrim" onClick={() => setShowFilters(false)}>
          <FiltersSheet
            initialYear={filterYear}
            onDone={(y) => {
              setFilterYear(y);
              setShowFilters(false);
            }}
            onClose={() => setShowFilters(false)}
          />
        </div>
      )}
    </div>
  );
}

function FiltersSheet({
  initialYear,
  onDone,
  onClose,
}: {
  initialYear: number;
  onDone: (year: number) => void;
  onClose: () => void;
}) {
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const years = ["All", "1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year"];
  return (
    <div className="sp-sheet sp-filters-sheet" onClick={(e) => e.stopPropagation()}>
      <div className="head">
        <h2>Filters</h2>
        <button className="sp-icon-btn" onClick={onClose} aria-label="Close">
          <img src="/svgs/close_button.svg" alt="" width={22} height={22} />
        </button>
      </div>
      <div className="year-label">Year</div>
      <div className="sp-filter-year-chips">
        {years.map((label, i) => (
          <button
            key={label}
            className={`sp-chip${selectedYear === i ? " selected" : ""}`}
            style={{ marginLeft: 0 }}
            onClick={() => setSelectedYear(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sp-filters-done">
        <button className="sp-material-btn" onClick={() => onDone(selectedYear)}>
          <span className="label">Done</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Files list (per course)
// ---------------------------------------------------------------------------

export function FilesListPage({ courseCode }: { courseCode: string }) {
  const store = useStore();
  const nav = useDestinationNav();
  const files = useLoadable(() => remoteDataSource.fetchFiles(courseCode));
  const fst = files.state;

  useEffect(() => {
    void store.getBookmarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fst.status === "initial" || fst.status === "loading") return <Loader />;

  if (fst.status === "failure")
    return (
      <>
        <PageHead title={courseCode} trail={["Explore", courseCode]} />
        <div className="sp-page" style={{ paddingTop: 0 }}>
          <ConnectivityAwareFailureView
            onRetry={() => void files.reload()}
            onlineErrorBuilder={() => (
              <div className="sp-failure-view">
                <div className="column">
                  <ErrorOutlineIcon size={64} className="err-icon" />
                  <h3>Error loading files</h3>
                  <p>{fst.message}</p>
                </div>
              </div>
            )}
          />
        </div>
      </>
    );

  const bookmarkedIds = new Set(
    store.bookmarks.status === "loaded"
      ? store.bookmarks.data.map((f) => f.id)
      : [],
  );

  const approvedFiles = fst.data.filter((f) => f.status === "approved");

  return (
    <div className="sp-page">
      <PageHead title={courseCode} trail={["Explore", courseCode]} />
      <p style={{ margin: "-8px 0 20px", fontSize: 13.5, color: "var(--sp-hint-grey)" }}>
        {approvedFiles.length} approved {approvedFiles.length === 1 ? "file" : "files"} · open any
        file in a new tab, or use ⋮ to bookmark, download or report it.
      </p>
      <FileTabs
        screen={courseCode}
        allFiles={approvedFiles}
        buildTile={(file) => (
          <FileTile
            file={file}
            isBookmarked={bookmarkedIds.has(file.id)}
          />
        )}
      />
    </div>
  );
}
