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
import { GlobalSearch } from "../components/nav/GlobalSearch";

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
    <div className="sp-page sp-explore-page">
      <div className="sp-page-header sp-explore-head">
        <div className="sp-page-title">Explore</div>
        <div className="sp-page-subtitle">
          Browse study material department by department.
        </div>
      </div>
      <div className="sp-mobile-global-search">
        <GlobalSearch placeholder="Search departments, courses or files..." />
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
          {st.data.map((branch, i) => (
            <BranchCard key={branch.id} branch={branch} colorIndex={i} />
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
  branchColor,
}: {
  branchId: string;
  branchName: string;
  branchColor?: string;
}) {
  const store = useStore();
  const nav = useDestinationNav();
  const courses = useLoadable(() => remoteDataSource.fetchCourses(branchId));
  const [filterYear, setFilterYear] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [expandedElectives, setExpandedElectives] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const st = courses.state;

  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (st.status === "initial" || st.status === "loading") return <Loader />;

  if (st.status === "failure")
    return (
      <>
        <PageHead title={branchName} />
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

  const sq = searchQuery.trim().toLowerCase();
  const matchesSearch = (c: Course) =>
    sq === "" ||
    c.courseCode.toLowerCase().includes(sq) ||
    c.courseName.toLowerCase().includes(sq);

  // Separate core curriculum courses (sem 1-10) and electives (sem 0)
  const coreCourses = allCourses.filter((c) => c.semester > 0 && matchesSearch(c));
  const electiveCourses = allCourses.filter((c) => c.semester === 0 && matchesSearch(c));

  // Group core courses by semester
  const semesterMap = new Map<number, Course[]>();
  for (const c of coreCourses) {
    const list = semesterMap.get(c.semester) ?? [];
    list.push(c);
    semesterMap.set(c.semester, list);
  }

  // Filter based on filterYear:
  // 0: All
  // 1-5: Specific Year (show sem 2Y-1 and 2Y)
  // -1: Electives / More only
  const yearSemesters =
    filterYear === 0
      ? semesterMap
      : filterYear === -1
        ? new Map<number, Course[]>()
        : new Map(
            [...semesterMap.entries()].filter(
              ([sem]) => sem === 2 * filterYear - 1 || sem === 2 * filterYear,
            ),
          );
  const sortedSemesters = [...yearSemesters.keys()].sort((a, b) => a - b);
  const showElectives =
    (filterYear === 0 || filterYear === -1) && electiveCourses.length > 0;
  const isElectivesExpanded = filterYear === -1 || expandedElectives || sq !== "";

  return (
    <div className="sp-page sp-course-list-page">
      <PageHead
        title={branchName}
        action={
          <button
            type="button"
            className="sp-header-action-btn"
            onClick={() => setShowFilters(true)}
            aria-label="Filters"
          >
            <img src="/svgs/filters.svg" alt="" width={22} height={22} />
          </button>
        }
      />

      <div className="sp-search-field sp-course-search-field" style={{ marginBottom: 16 }}>
        <span className="prefix">
          <img src="/svgs/search_icon.svg" alt="" width={20} height={20} />
        </span>
        <input
          value={searchQuery}
          placeholder={`Search courses in ${branchName}...`}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery !== "" && (
          <button
            type="button"
            className="sp-gsearch-clear"
            aria-label="Clear search"
            onClick={() => setSearchQuery("")}
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        )}
      </div>

      {sortedSemesters.length === 0 && !showElectives ? (
        <div className="sp-section-empty">
          <span className="big">No courses found</span>
          <span>{sq !== "" ? `No results for “${searchQuery}”` : "Try a different year filter."}</span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {sortedSemesters.map((semester) => {
            const list = yearSemesters.get(semester)!;
            return (
              <section key={semester} className="sp-semester-block">
                <div className="sp-section-header">
                  <span className="sp-semester-title">Semester {semester}</span>
                  <span style={{ flex: 1 }} />
                </div>
                <div style={{ height: 16 }} />
                <div className="sp-course-grid">
                  {list.map((course) => (
                    <CourseCard
                      key={course.id}
                      course={course}
                      pinned={pinnedIds.has(course.id)}
                      branchColor={branchColor}
                    />
                  ))}
                </div>
              </section>
            );
          })}

          {showElectives && (
            <section className="sp-semester-block">
              <div
                className="sp-section-header"
                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
                onClick={() => setExpandedElectives((prev) => !prev)}
              >
                <span>More Courses & Electives</span>
                <span style={{ flex: 1 }} />
                <button
                  type="button"
                  className="sp-chip"
                  style={{ fontSize: 12, padding: "4px 10px", margin: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedElectives((prev) => !prev);
                  }}
                >
                  {isElectivesExpanded ? "Collapse" : "View All"}
                </button>
              </div>
              {isElectivesExpanded && (
                <>
                  <div style={{ height: 16 }} />
                  <div className="sp-course-grid">
                    {electiveCourses.map((course) => (
                      <CourseCard
                        key={course.id}
                        course={course}
                        pinned={pinnedIds.has(course.id)}
                        branchColor={branchColor}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}
      <div style={{ height: 12 }} />

      {showFilters && (
        <div className="sp-sheet-scrim" onClick={() => setShowFilters(false)}>
          <FiltersSheet
            initialYear={filterYear}
            hasElectives={electiveCourses.length > 0}
            onDone={(y) => {
              setFilterYear(y);
              if (y === -1) setExpandedElectives(true);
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
  hasElectives,
  onDone,
  onClose,
}: {
  initialYear: number;
  hasElectives: boolean;
  onDone: (year: number) => void;
  onClose: () => void;
}) {
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const years = [
    { label: "All", value: 0 },
    { label: "1st Year", value: 1 },
    { label: "2nd Year", value: 2 },
    { label: "3rd Year", value: 3 },
    { label: "4th Year", value: 4 },
    { label: "5th Year", value: 5 },
    ...(hasElectives ? [{ label: "More / Electives", value: -1 }] : []),
  ];
  return (
    <div className="sp-sheet sp-filters-sheet" onClick={(e) => e.stopPropagation()}>
      <div className="head">
        <h2>Filters</h2>
        <button className="sp-icon-btn" onClick={onClose} aria-label="Close">
          <img src="/svgs/close_button.svg" alt="" width={22} height={22} />
        </button>
      </div>
      <div className="year-label">Year / Category</div>
      <div className="sp-filter-year-chips">
        {years.map(({ label, value }) => (
          <button
            key={value}
            className={`sp-chip${selectedYear === value ? " selected" : ""}`}
            style={{ marginLeft: 0 }}
            onClick={() => setSelectedYear(value)}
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
        <PageHead title={courseCode} />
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
      <PageHead title={courseCode} />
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
