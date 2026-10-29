/// Ports of explore_page.dart, course_list_page.dart and files_list_page.dart,
/// plus the FiltersPage modal bottom sheet — laid out as website pages with
/// breadcrumb wayfinding and desktop-scale grids.
import { useEffect, useMemo, useState } from "react";
import { remoteDataSource } from "../api/remoteDataSource";
import { useLoadable, useStore } from "../store/store";
import type { Course } from "../types";
import {
  ExplorePageSkeleton,
  CourseListPageSkeleton,
  FilesListPageSkeleton,
} from "../components/Loader";
import { ScrollSection } from "../components/ScrollSection";
import { BranchCard, CourseCard, COMPONENT_BADGE, type BadgePlacement } from "../components/Cards";
import { FileTabs } from "../components/FileTabs";
import { FileTile } from "../components/FileTile";
import { SPSelect } from "../components/SPSelect";
import {
  ConnectivityAwareFailureView,
} from "../components/ConnectivityAwareFailureView";
import { ErrorOutlineIcon } from "../components/icons";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { useSPSnackbar } from "../services/snackbar";
import { PageHead } from "./HomePages";
import { GlobalSearch, findCourseByCode } from "../components/nav/GlobalSearch";

// ---------------------------------------------------------------------------
// Explore
// ---------------------------------------------------------------------------

export function ExplorePage() {
  const branches = useLoadable(signal => remoteDataSource.fetchBranches(signal));
  const [tab, setTab] = useState(0);
  const st = branches.state;

  if (st.status === "initial" || st.status === "loading") return <ExplorePageSkeleton />;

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
          Browse study material department by department or institute-wide electives.
        </div>
      </div>
      <div className="sp-mobile-global-search">
        <GlobalSearch placeholder="Search departments, courses or your files..." />
      </div>
      <div className="sp-explore-tabs" role="tablist">
        {["Academics", "Campus Electives"].map((label, i) => (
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
      <div style={{ display: tab === 0 ? "block" : "none" }}>
        <ScrollSection scroll maxHeight={null}>
          {st.data.map((branch, i) => (
            <BranchCard key={branch.id} branch={branch} colorIndex={i} />
          ))}
        </ScrollSection>
      </div>
      <div style={{ display: tab === 1 ? "block" : "none" }}>
        <CampusElectivesView />
      </div>
      <div style={{ height: 12 }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Campus Electives Hub (Institute-Wide OECs, HSSEC, Minors)
// ---------------------------------------------------------------------------

const PREFIX_DEPT_MAP: Record<string, string> = {
  // Architecture
  AR: "Department of Architecture & Planning",
  ARC: "Department of Architecture & Planning",
  ARL: "Department of Architecture & Planning",
  ARO: "Department of Architecture & Planning",
  ARP: "Department of Architecture & Planning",
  ART: "Department of Architecture & Planning",

  // Biosciences & Bioengineering
  BE: "Department of Bioscience & Bioengineering",
  BEC: "Department of Bioscience & Bioengineering",
  BEE: "Department of Bioscience & Bioengineering",
  BEL: "Department of Bioscience & Bioengineering",
  BEO: "Department of Bioscience & Bioengineering",
  BEP: "Department of Bioscience & Bioengineering",
  BET: "Department of Bioscience & Bioengineering",
  BS: "Department of Bioscience & Bioengineering",
  BSB: "Department of Bioscience & Bioengineering",
  BIO: "Department of Bioscience & Bioengineering",

  // Civil Engineering
  CE: "Department of Civil Engineering",
  CEC: "Department of Civil Engineering",
  CEE: "Department of Civil Engineering",
  CEL: "Department of Civil Engineering",
  CEN: "Department of Civil Engineering",
  CEO: "Department of Civil Engineering",
  CEP: "Department of Civil Engineering",
  CET: "Department of Civil Engineering",

  // Chemical Engineering
  CH: "Department of Chemical Engineering",
  CHC: "Department of Chemical Engineering",
  CHE: "Department of Chemical Engineering",
  CHL: "Department of Chemical Engineering",
  CHO: "Department of Chemical Engineering",
  CHP: "Department of Chemical Engineering",
  CHT: "Department of Chemical Engineering",

  // Computer Science & Engineering
  CS: "Department of Computer Science & Engineering",
  CSC: "Department of Computer Science & Engineering",
  CSE: "Department of Computer Science & Engineering",
  CSL: "Department of Computer Science & Engineering",
  CSN: "Department of Computer Science & Engineering",
  CSO: "Department of Computer Science & Engineering",
  CSP: "Department of Computer Science & Engineering",
  CST: "Department of Computer Science & Engineering",

  // Chemistry
  CY: "Department of Chemistry",
  CYB: "Department of Chemistry",
  CYC: "Department of Chemistry",
  CYL: "Department of Chemistry",
  CYN: "Department of Chemistry",
  CYO: "Department of Chemistry",
  CYP: "Department of Chemistry",
  CYT: "Department of Chemistry",

  // Data Science & AI
  DA: "Mehta Family School of Data Science and Artificial Intelligence",
  DAC: "Mehta Family School of Data Science and Artificial Intelligence",
  DAI: "Mehta Family School of Data Science and Artificial Intelligence",
  DAL: "Mehta Family School of Data Science and Artificial Intelligence",
  DAP: "Mehta Family School of Data Science and Artificial Intelligence",
  DAT: "Mehta Family School of Data Science and Artificial Intelligence",
  DS: "Mehta Family School of Data Science and Artificial Intelligence",
  DSA: "Mehta Family School of Data Science and Artificial Intelligence",

  // Design
  DE: "Department of Design",
  DEB: "Department of Design",
  DEC: "Department of Design",
  DEL: "Department of Design",
  DEO: "Department of Design",
  DEP: "Department of Design",
  DES: "Department of Design",
  DN: "Department of Design",

  // Disaster Mitigation
  DM: "Centre of Excellence in Disaster Mitigation and Management",
  DMO: "Centre of Excellence in Disaster Mitigation and Management",

  // Electronics & Communication
  EC: "Department of Electronics & Communication Engineering",
  ECC: "Department of Electronics & Communication Engineering",
  ECE: "Department of Electronics & Communication Engineering",
  ECL: "Department of Electronics & Communication Engineering",
  ECN: "Department of Electronics & Communication Engineering",
  ECO: "Department of Electronics & Communication Engineering",
  ECP: "Department of Electronics & Communication Engineering",
  ECT: "Department of Electronics & Communication Engineering",

  // Electrical Engineering
  EE: "Department of Electrical Engineering",
  EEC: "Department of Electrical Engineering",
  EEE: "Department of Electrical Engineering",
  EEL: "Department of Electrical Engineering",
  EEN: "Department of Electrical Engineering",
  EEO: "Department of Electrical Engineering",
  EET: "Department of Electrical Engineering",

  // Earthquake Engineering
  EQ: "Department of Earthquake Engineering",
  EQO: "Department of Earthquake Engineering",

  // Earth Sciences
  ES: "Department of Earth Sciences",
  ESE: "Department of Earth Sciences",
  ESO: "Department of Earth Sciences",
  ESS: "Department of Earth Sciences",

  // Hydro & Renewable Energy
  HR: "Department of Hydro and Renewable Energy",
  HRC: "Department of Hydro and Renewable Energy",
  HRE: "Department of Hydro and Renewable Energy",
  HRL: "Department of Hydro and Renewable Energy",
  HRO: "Department of Hydro and Renewable Energy",
  HRT: "Department of Hydro and Renewable Energy",
  EN: "Department of Hydro and Renewable Energy",

  // Humanities & Social Sciences
  HS: "Department of Humanities and Social Sciences",
  HSC: "Department of Humanities and Social Sciences",
  HSI: "Department of Humanities and Social Sciences",
  HSL: "Department of Humanities and Social Sciences",
  HSO: "Department of Humanities and Social Sciences",
  HSP: "Department of Humanities and Social Sciences",
  HSS: "Department of Humanities and Social Sciences",
  HSSEC: "Department of Humanities and Social Sciences",

  // Hydrology
  HY: "Department of Hydrology",
  HYE: "Department of Hydrology",
  HYO: "Department of Hydrology",

  // Indian Knowledge Systems
  IK: "Centre for Indian Knowledge Systems",
  IKO: "Centre for Indian Knowledge Systems",
  IKS: "Centre for Indian Knowledge Systems",

  // Mathematics
  MA: "Department of Mathematics",
  MAB: "Department of Mathematics",
  MAC: "Department of Mathematics",
  MAI: "Department of Mathematics",
  MAL: "Department of Mathematics",
  MAN: "Department of Mathematics",
  MAO: "Department of Mathematics",
  MAP: "Department of Mathematics",
  MAT: "Department of Mathematics",

  // Mechanical & Industrial Engineering
  ME: "Department of Mechanical and Industrial Engineering",
  MEL: "Department of Mechanical and Industrial Engineering",
  MEN: "Department of Mechanical and Industrial Engineering",
  MI: "Department of Mechanical and Industrial Engineering",
  MIC: "Department of Mechanical and Industrial Engineering",
  MIE: "Department of Mechanical and Industrial Engineering",
  MIL: "Department of Mechanical and Industrial Engineering",
  MIO: "Department of Mechanical and Industrial Engineering",
  MIP: "Department of Mechanical and Industrial Engineering",
  MIT: "Department of Mechanical and Industrial Engineering",

  // Management Studies
  MS: "Department of Management Studies",
  MSI: "Department of Management Studies",
  MSJ: "Department of Management Studies",
  MSO: "Department of Management Studies",
  BM: "Department of Management Studies",

  // Metallurgical & Materials Engineering
  MT: "Department of Metallurgical and Materials Engineering",
  MTC: "Department of Metallurgical and Materials Engineering",
  MTE: "Department of Metallurgical and Materials Engineering",
  MTL: "Department of Metallurgical and Materials Engineering",
  MTN: "Department of Metallurgical and Materials Engineering",
  MTO: "Department of Metallurgical and Materials Engineering",
  MTP: "Department of Metallurgical and Materials Engineering",
  MTT: "Department of Metallurgical and Materials Engineering",

  // Nanotechnology
  NT: "Centre for Nanotechnology",
  NTO: "Centre for Nanotechnology",

  // Physics
  PH: "Department of Physics",
  PHB: "Department of Physics",
  PHC: "Department of Physics",
  PHI: "Department of Physics",
  PHL: "Department of Physics",
  PHN: "Department of Physics",
  PHO: "Department of Physics",
  PHP: "Department of Physics",
  PHT: "Department of Physics",

  // Paper Technology
  PP: "Department of Paper Technology",
  PPT: "Department of Paper Technology",

  // Sustainable Energy
  SE: "Centre for Sustainable Energy",
  SEO: "Centre for Sustainable Energy",

  // Tinkering and Mentoring
  TM: "Tinkering and Mentoring",
  TMI: "Tinkering and Mentoring",

  // Transportation Systems
  TS: "Centre for Transportation Systems",
  TSO: "Centre for Transportation Systems",

  // Water Resources
  WR: "Department of Water Resources Development and Management",
  WRO: "Department of Water Resources Development and Management",
};

export function getDepartmentOfCourse(c: Course): string {
  const prefix = c.courseCode.split("-")[0]?.trim().toUpperCase();
  if (prefix) {
    if (PREFIX_DEPT_MAP[prefix]) return PREFIX_DEPT_MAP[prefix];
    const code2 = prefix.slice(0, 2);
    if (PREFIX_DEPT_MAP[code2]) return PREFIX_DEPT_MAP[code2];
  }
  if (c.department && c.department.trim() !== "") return c.department;
  return "General / Interdisciplinary";
}

export function CampusElectivesView() {
  const store = useStore();
  const electives = useLoadable(signal => remoteDataSource.fetchCampusElectives(undefined, signal));
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const badgePlacement: BadgePlacement = "inline";

  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const st = electives.state;

  if (st.status === "initial" || st.status === "loading")
    return <CourseListPageSkeleton branchName="Campus Electives" />;

  if (st.status === "failure")
    return (
      <ConnectivityAwareFailureView
        onRetry={() => void electives.reload()}
        onlineErrorBuilder={() => (
          <div className="sp-failure-view">
            <div className="column">
              <ErrorOutlineIcon size={64} className="err-icon" />
              <h3>Error loading campus electives</h3>
              <p>{st.message}</p>
            </div>
          </div>
        )}
      />
    );

  const courses = st.data;
  const pinnedIds = new Set(
    store.pins.status === "loaded" ? store.pins.data.map((p) => p.id) : [],
  );

  const departments = Array.from(
    new Set(courses.map(getDepartmentOfCourse).filter(Boolean)),
  ).sort();

  const filtered = courses.filter((c) => {
    const dept = getDepartmentOfCourse(c);
    const matchesType =
      !selectedType ||
      c.component === selectedType ||
      c.components?.includes(selectedType);

    const matchesDept =
      !selectedDept ||
      dept === selectedDept ||
      dept.replace(/\s*&\s*/g, " and ").toLowerCase() === selectedDept.replace(/\s*&\s*/g, " and ").toLowerCase();

    return matchesType && matchesDept;
  });

  const typeOptions = [
    { label: "All Types", value: null },
    { label: "Open Electives (OEC)", value: "OEC" },
    { label: "Humanities (HSSEC)", value: "HSSEC" },
    { label: "Minors (MSC)", value: "MSC" },
  ];

  return (
    <div className="sp-campus-electives-view">
      <div className="sp-electives-toolbar">
        <div className="sp-electives-types">
          {typeOptions.map(({ label, value }) => (
            <button
              key={value ?? "all"}
              type="button"
              className={`sp-chip${selectedType === value ? " selected" : ""}`}
              style={{ marginLeft: 0 }}
              onClick={() => setSelectedType(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {departments.length > 0 && (
          <div className="sp-dept-dropdown-container">
            <SPSelect
              id="sp-dept-select"
              aria-label="Filter by department"
              variant="filter"
              value={selectedDept ?? ""}
              placeholder={`All Departments (${departments.length})`}
              options={[
                { value: "", label: `All Departments (${departments.length})` },
                ...departments.map((dept) => ({
                  value: dept,
                  label: dept.replace(/^Department of |^Centre for |^Centre of Excellence in /i, ""),
                })),
              ]}
              searchable={departments.length > 6}
              onChange={(val) => {
                setSelectedDept(val || null);
              }}
            />
          </div>
        )}
      </div>

      <div style={{ height: 16 }} />

      {filtered.length === 0 ? (
        <div className="sp-section-empty" style={{ minHeight: 200 }}>
          <span className="big">No electives found</span>
          <span>Try clearing your filters.</span>
        </div>
      ) : (
        <ScrollSection scroll={false} maxHeight={null}>
          {filtered.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              pinned={pinnedIds.has(course.id)}
              showSilentBadge={true}
              badgePlacement={badgePlacement}
            />
          ))}
        </ScrollSection>
      )}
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
  const courses = useLoadable(signal => remoteDataSource.fetchCourses(branchId, undefined, signal), branchId);
  const [filterYear, setFilterYear] = useState(0);
  const [filterComponent, setFilterComponent] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [expandedElectives, setExpandedElectives] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const st = courses.state;

  useEffect(() => {
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (st.status === "initial" || st.status === "loading")
    return <CourseListPageSkeleton branchName={branchName} />;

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

  const availableComponents = Array.from(
    new Set(allCourses.map((c) => c.component).filter(Boolean) as string[]),
  );

  const sq = searchQuery.trim().toLowerCase();
  const matchesSearch = (c: Course) =>
    sq === "" ||
    c.courseCode.toLowerCase().includes(sq) ||
    c.courseName.toLowerCase().includes(sq);

  const matchesComponent = (c: Course) => {
    if (!filterComponent) return true;
    if (filterComponent === "FOUNDATION") {
      return ["BSC", "ESC", "HSSC", "DSC", "MC", "ESSC", "TMI"].includes(c.component ?? "");
    }
    return c.component === filterComponent;
  };

  // Separate core curriculum courses (sem 1-10) and electives (sem 0)
  const coreCourses = allCourses.filter(
    (c) => c.semester > 0 && matchesSearch(c) && matchesComponent(c),
  );
  const electiveCourses = allCourses.filter(
    (c) => c.semester === 0 && matchesSearch(c) && matchesComponent(c),
  );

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
  const isElectivesExpanded = filterYear === -1 || expandedElectives || sq !== "" || filterComponent !== null;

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

      <div className="sp-search-field sp-course-search-field" style={{ marginBottom: 12 }}>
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

      {(filterYear !== 0 || filterComponent !== null) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {filterYear !== 0 && (
            <button
              type="button"
              className="sp-chip selected"
              style={{ fontSize: 12, padding: "4px 10px", margin: 0 }}
              onClick={() => setFilterYear(0)}
            >
              Year: {filterYear === -1 ? "More / Electives" : `Year ${filterYear}`} ✕
            </button>
          )}
          {filterComponent !== null && (
            <button
              type="button"
              className="sp-chip selected"
              style={{ fontSize: 12, padding: "4px 10px", margin: 0 }}
              onClick={() => setFilterComponent(null)}
            >
              Component: {COMPONENT_BADGE[filterComponent]?.label ?? filterComponent} ✕
            </button>
          )}
        </div>
      )}

      {sortedSemesters.length === 0 && !showElectives ? (
        <div className="sp-section-empty">
          <span className="big">No courses found</span>
          <span>
            {sq !== ""
              ? `No results for “${searchQuery}”`
              : "Try clearing your year or component filters."}
          </span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {sortedSemesters.map((semester) => {
            const list = yearSemesters.get(semester) ?? [];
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
                      showSilentBadge={true}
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
                <span>Electives & Other Courses</span>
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
                  {isElectivesExpanded ? "Collapse" : `View All (${electiveCourses.length})`}
                </button>
              </div>
              {isElectivesExpanded && (
                <>
                  <div style={{ height: 16 }} />
                  {renderElectiveSubsections(electiveCourses, pinnedIds, branchColor)}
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
            initialComponent={filterComponent}
            hasElectives={allCourses.some((c) => c.semester === 0)}
            availableComponents={availableComponents}
            onDone={(y, comp) => {
              setFilterYear(y);
              setFilterComponent(comp);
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

function renderElectiveSubsections(
  courses: Course[],
  pinnedIds: Set<string>,
  branchColor?: string,
) {
  const sections = [
    { key: "PEC", label: "Department Electives", abbr: "PEC" },
    { key: "TEB", label: "Talent Enhancement Baskets", abbr: "TEB" },
    { key: "OEC", label: "Open Electives (offered here)", abbr: "OEC" },
    { key: "MSC", label: "Minor Specialization", abbr: "MSC" },
    { key: "DHC", label: "Departmental Honours", abbr: "DHC" },
  ];

  const matchedKeys = new Set<string>();
  const renderedSections: React.ReactNode[] = [];

  for (const sec of sections) {
    const list = courses.filter((c) => c.component === sec.key);
    if (list.length > 0) {
      matchedKeys.add(sec.key);
      renderedSections.push(
        <div key={sec.key} style={{ marginBottom: 20 }}>
          <div className="sp-elective-subsection-title">
            <span>{sec.label}</span>
            <span className="sp-elective-count-badge">{list.length}</span>
          </div>
          <div className="sp-course-grid">
            {list.map((c) => (
              <CourseCard
                key={c.id}
                course={c}
                pinned={pinnedIds.has(c.id)}
                branchColor={branchColor}
                showSilentBadge={true}
              />
            ))}
          </div>
        </div>,
      );
    }
  }

  const otherList = courses.filter((c) => !c.component || !matchedKeys.has(c.component));
  if (otherList.length > 0) {
    renderedSections.push(
      <div key="other" style={{ marginBottom: 20 }}>
        <div className="sp-elective-subsection-title">
          <span>Other Courses</span>
          <span className="sp-elective-count-badge">{otherList.length}</span>
        </div>
        <div className="sp-course-grid">
          {otherList.map((c) => (
            <CourseCard
              key={c.id}
              course={c}
              pinned={pinnedIds.has(c.id)}
              branchColor={branchColor}
              showSilentBadge={true}
            />
          ))}
        </div>
      </div>,
    );
  }

  return <div className="sp-elective-subsections">{renderedSections}</div>;
}

function FiltersSheet({
  initialYear,
  initialComponent,
  hasElectives,
  availableComponents,
  onDone,
  onClose,
}: {
  initialYear: number;
  initialComponent: string | null;
  hasElectives: boolean;
  availableComponents: string[];
  onDone: (year: number, component: string | null) => void;
  onClose: () => void;
}) {
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedComponent, setSelectedComponent] = useState(initialComponent);

  const years = [
    { label: "All", value: 0 },
    { label: "1st Year", value: 1 },
    { label: "2nd Year", value: 2 },
    { label: "3rd Year", value: 3 },
    { label: "4th Year", value: 4 },
    { label: "5th Year", value: 5 },
    ...(hasElectives ? [{ label: "More / Electives", value: -1 }] : []),
  ];

  const hasFoundation = availableComponents.some((c) =>
    ["BSC", "ESC", "HSSC", "DSC", "MC", "ESSC", "TMI"].includes(c),
  );

  const compOptions: { label: string; value: string | null }[] = [
    { label: "All", value: null },
  ];
  if (availableComponents.includes("PCC")) {
    compOptions.push({ label: "Core (PCC)", value: "PCC" });
  }
  if (hasFoundation) {
    compOptions.push({ label: "Foundation", value: "FOUNDATION" });
  }
  if (availableComponents.includes("PEC")) {
    compOptions.push({ label: "Dept Electives (PEC)", value: "PEC" });
  }
  if (availableComponents.includes("TEB")) {
    compOptions.push({ label: "Baskets (TEB)", value: "TEB" });
  }
  if (availableComponents.includes("OEC")) {
    compOptions.push({ label: "Open Electives (OEC)", value: "OEC" });
  }
  if (availableComponents.includes("MSC")) {
    compOptions.push({ label: "Minors (MSC)", value: "MSC" });
  }
  if (availableComponents.includes("DHC")) {
    compOptions.push({ label: "Honours (DHC)", value: "DHC" });
  }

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

      {compOptions.length > 2 && (
        <>
          <div className="year-label" style={{ marginTop: 20 }}>Component</div>
          <div className="sp-filter-year-chips">
            {compOptions.map(({ label, value }) => (
              <button
                key={value ?? "all"}
                className={`sp-chip${selectedComponent === value ? " selected" : ""}`}
                style={{ marginLeft: 0 }}
                onClick={() => setSelectedComponent(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="sp-filters-done">
        <button className="sp-material-btn" onClick={() => onDone(selectedYear, selectedComponent)}>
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
  const snackbar = useSPSnackbar();
  const [pinBusy, setPinBusy] = useState(false);
  const course = useLoadable(() => findCourseByCode(courseCode, store.getPins), courseCode);
  const pinned = store.pins.status === "loaded" && store.pins.data.some(c => c.courseCode === courseCode);
  const currentCourse = course.state.status === "loaded" ? course.state.data : null;
  const pinAction = (
    <button type="button" className="sp-outlined-btn" aria-pressed={pinned}
      disabled={pinBusy || currentCourse == null || store.pins.status !== "loaded"}
      onClick={async () => {
        if (!currentCourse || pinBusy) return;
        setPinBusy(true);
        try {
          const result = await store.togglePin(currentCourse.id, !pinned);
          snackbar(result.ok ? (pinned ? "Course unpinned" : "Course pinned") : result.message);
        } finally { setPinBusy(false); }
      }}>
      {pinned ? "Unpin course" : "Pin course"}
    </button>
  );
  const files = useLoadable(signal => remoteDataSource.fetchFiles(courseCode, signal), courseCode);
  const fst = files.state;

  useEffect(() => {
    void store.getBookmarks();
    void store.getPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fst.status === "initial" || fst.status === "loading")
    return <FilesListPageSkeleton courseCode={courseCode} />;

  if (fst.status === "failure")
    return (
      <>
        <PageHead title={courseCode} action={pinAction} />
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
      <PageHead title={courseCode} action={pinAction} />
      <FileTabs
        screen={courseCode}
        allFiles={approvedFiles}
        buildTile={(file) => (
          <FileTile
            file={file}
            isBookmarked={bookmarkedIds.has(file.id)} bookmarkReady={store.bookmarks.status === "loaded"}
          />
        )}
      />
    </div>
  );
}
