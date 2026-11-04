import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CourseCard, COMPONENT_BADGE } from "../components/Cards";
import { CampusElectivesView, CourseListPage } from "../pages/ExplorePages";
import { UploadPage } from "../pages/ProfilePages";
import { FileTabs } from "../components/FileTabs";
import { FileTile } from "../components/FileTile";
import type { Course, SPFile } from "../types";

const mockPush = vi.fn();

vi.mock("../navigation/StudyPortalMain", () => ({
  useOptionalDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: vi.fn(),
  }),
  useDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: vi.fn(),
  }),
}));

vi.mock("../store/store", () => ({
  useStore: () => ({
    pins: { status: "loaded", data: [] },
    togglePin: vi.fn().mockResolvedValue({ ok: true }),
    getPins: vi.fn(),
    getBookmarks: vi.fn(),
  }),
  useLoadable: (fn: () => Promise<any>) => {
    // Return mock courses synchronously for test
    return {
      state: {
        status: "loaded",
        data: mockSampleCourses,
      },
      reload: vi.fn(),
    };
  },
}));

vi.mock("../components/snackbar/SPSnackbar", () => ({
  useSPSnackbar: () => vi.fn(),
}));

const mockSampleCourses: (Course & { name?: string })[] = [
  {
    id: "c1",
    name: "CS-201 Data Structures",
    courseCode: "CS-201",
    courseName: "Data Structures",
    semester: 3,
    component: "PCC",
    components: ["PCC"],
  },
  {
    id: "c2",
    name: "CSL-702 Machine Learning",
    courseCode: "CSL-702",
    courseName: "Machine Learning",
    semester: 0,
    component: "PEC",
    components: ["PEC"],
  },
  {
    id: "c3",
    name: "CST-101 Open Elective",
    courseCode: "CST-101",
    courseName: "Web Technologies",
    semester: 0,
    component: "TEB",
    components: ["TEB"],
  },
  {
    id: "c4",
    courseCode: "MTO-103",
    courseName: "NDT Tech",
    semester: 0,
    component: "OEC",
    components: ["OEC"],
    department: "Department of Metallurgical and Materials Engineering",
  },
  {
    id: "c5",
    courseCode: "HSS-201",
    courseName: "General Sociology",
    semester: 0,
    component: "HSSEC",
    components: ["HSSEC"],
    department: "Department of Humanities and Social Sciences",
  },
];

describe("Curriculum Components UI & UX", () => {
  it("renders elective component badge for PEC course", () => {
    const course: Course = {
      id: "c-pec",
      courseCode: "CSL-702",
      courseName: "Machine Learning",
      semester: 5,
      component: "PEC",
    };

    render(<CourseCard course={course} pinned={false} />);
    const badge = screen.getByText("PEC");
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass("sp-component-badge");
    expect(badge).toHaveAttribute("title", "PEC · Dept Elective");
  });

  it("renders basket badge for TEB course", () => {
    const course: Course = {
      id: "c-teb",
      courseCode: "CST-101",
      courseName: "Web Tech",
      semester: 0,
      component: "TEB",
    };

    render(<CourseCard course={course} pinned={false} />);
    const badge = screen.getByText("TEB");
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute("title", "TEB · Basket");
  });

  it("silences core (PCC) badge by default in semester grid to prevent visual clutter", () => {
    const course: Course = {
      id: "c-pcc",
      courseCode: "CS-201",
      courseName: "Data Structures",
      semester: 3,
      component: "PCC",
    };

    render(<CourseCard course={course} pinned={false} showSilentBadge={false} />);
    expect(screen.queryByText("PCC")).not.toBeInTheDocument();
  });

  it("shows core badge when showSilentBadge is explicitly enabled", () => {
    const course: Course = {
      id: "c-pcc",
      courseCode: "CS-201",
      courseName: "Data Structures",
      semester: 3,
      component: "PCC",
    };

    render(<CourseCard course={course} pinned={false} showSilentBadge={true} />);
    const badge = screen.getByText("PCC");
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute("title", "PCC · Core");
  });

  it("renders CampusElectivesView with background card, filter chips, and no search bar", () => {
    const { container } = render(<CampusElectivesView />);

    // Search bar should be removed from Campus Electives
    expect(screen.queryByPlaceholderText(/search open electives/i)).not.toBeInTheDocument();

    // Verify course cards are wrapped in ScrollSection background container (.sp-scroll-section)
    const scrollSection = container.querySelector(".sp-scroll-section");
    expect(scrollSection).toBeInTheDocument();

    // Check filter chips
    expect(screen.getByRole("button", { name: "All Types" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Electives (OEC)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Humanities (HSSEC)" })).toBeInTheDocument();

    // Check course cards present
    expect(screen.getByText("MTO-103")).toBeInTheDocument();
    expect(screen.getByText("HSS-201")).toBeInTheDocument();

    // Verify Design Comparison banner is removed
    expect(screen.queryByText(/Design Comparison: Curriculum Component Badge Placement/i)).not.toBeInTheDocument();

    // Filter by Open Electives
    fireEvent.click(screen.getByRole("button", { name: "Open Electives (OEC)" }));
    expect(screen.getByText("MTO-103")).toBeInTheDocument();
    expect(screen.queryByText("HSS-201")).not.toBeInTheDocument();

    // Reset type filter
    fireEvent.click(screen.getByRole("button", { name: "All Types" }));
    expect(screen.getByText("MTO-103")).toBeInTheDocument();
    expect(screen.getByText("HSS-201")).toBeInTheDocument();

    // Check Department dropdown exists and has no label beside it
    expect(screen.queryByText(/^Department:$/i)).not.toBeInTheDocument();
    const deptSelect = screen.getByLabelText(/filter by department/i);
    expect(deptSelect).toBeInTheDocument();
    fireEvent.change(deptSelect, {
      target: { value: "Department of Metallurgical and Materials Engineering" },
    });
    expect(screen.getByText("MTO-103")).toBeInTheDocument();
    expect(screen.queryByText("HSS-201")).not.toBeInTheDocument();
  });

  it("renders CourseListPage with elective subsections", () => {
    render(
      <CourseListPage
        branchId="branch-cs"
        branchName="Computer Science & Engineering"
      />,
    );

    expect(screen.getByText("Semester 3")).toBeInTheDocument();

    // Electives section
    expect(screen.getByText("Electives & Other Courses")).toBeInTheDocument();

    // Expand electives
    fireEvent.click(screen.getByText("Electives & Other Courses"));

    // Subsections by component
    expect(screen.getByText("Department Electives")).toBeInTheDocument();
    expect(screen.getByText("Talent Enhancement Baskets")).toBeInTheDocument();
  });

  it("renders Option 3 inline code chip right-aligned with left-aligned course code", () => {
    const course: Course = {
      id: "c-pec-test",
      courseCode: "CS-401",
      courseName: "Machine Learning",
      semester: 7,
      component: "PEC",
    };

    const { container } = render(<CourseCard course={course} pinned={false} />);
    const codeEl = container.querySelector(".code");
    expect(codeEl).toBeInTheDocument();

    const codeText = container.querySelector(".code-text");
    expect(codeText).toHaveTextContent("CS-401");

    const chip = container.querySelector(".sp-badge--inline");
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveTextContent("PEC");
  });

  it("renders component badge on pinned course by default", () => {
    const course: Course = {
      id: "c-pinned-core",
      courseCode: "CS-201",
      courseName: "Data Structures & Algorithms",
      semester: 3,
      component: "PCC",
    };

    const { container } = render(<CourseCard course={course} pinned={true} />);
    const chip = container.querySelector(".sp-badge--inline");
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveTextContent("PCC");
  });

  it("uses a year-only calendar on UploadPage and prevents choosing future years", () => {
    const currentYear = new Date().getFullYear();
    render(<UploadPage />);
    const yearInput = screen.getByRole("button", { name: "Material year" });
    expect(yearInput).toHaveTextContent("Select year");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    fireEvent.click(yearInput);
    expect(screen.getByRole("dialog", { name: "Choose material year" })).toBeInTheDocument();
    const future = screen.queryByRole("button", { name: String(currentYear + 1) });
    if (future) expect(future).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: String(currentYear) }));
    expect(yearInput).toHaveTextContent(String(currentYear));
    expect(screen.queryByRole("dialog", { name: "Choose material year" })).not.toBeInTheDocument();
  });

  it("renders FileTabs with year filter dropdown and without number of files badge", () => {
    const testFiles: SPFile[] = [
      {
        id: "f1",
        name: "Mid-Term 2024 Exam.pdf",
        type: "pyq",
        courseCode: "CS-201",
        year: 2024,
        s3Url: "",
        status: "approved",
        description: "",
        requestId: null,
      },
      {
        id: "f2",
        name: "End-Term 2023 Exam.pdf",
        type: "pyq",
        courseCode: "CS-201",
        year: 2023,
        s3Url: "",
        status: "approved",
        description: "",
        requestId: null,
      },
    ];

    const { container } = render(
      <FileTabs
        screen="CS-201"
        allFiles={testFiles}
        buildTile={(file) => <div key={file.id}>{file.name}</div>}
      />,
    );

    // Number of files badge must NOT be present
    expect(container.querySelector(".sp-files-count-badge")).not.toBeInTheDocument();
    expect(screen.queryByText(/2 files/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 files/i)).not.toBeInTheDocument();

    // Year filter dropdown must be present
    const yearSelect = screen.getByLabelText(/filter files by year/i);
    expect(yearSelect).toBeInTheDocument();
    expect(screen.getByText("Mid-Term 2024 Exam.pdf")).toBeInTheDocument();
    expect(screen.getByText("End-Term 2023 Exam.pdf")).toBeInTheDocument();

    // Filter by year 2024
    fireEvent.change(yearSelect, { target: { value: "2024" } });
    expect(screen.getByText("Mid-Term 2024 Exam.pdf")).toBeInTheDocument();
    expect(screen.queryByText("End-Term 2023 Exam.pdf")).not.toBeInTheDocument();

    // Filter by a year with no files
    fireEvent.change(yearSelect, { target: { value: "2022" } });
    expect(screen.queryByText("Mid-Term 2024 Exam.pdf")).not.toBeInTheDocument();
    expect(screen.queryByText("End-Term 2023 Exam.pdf")).not.toBeInTheDocument();
    expect(screen.queryByText("No files found for 2022")).not.toBeInTheDocument();
    expect(screen.getByText("Not able to find what you want?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Request files for CS-201/i })).toBeInTheDocument();

    // Reset to All Years
    fireEvent.change(yearSelect, { target: { value: "" } });
    expect(screen.getByText("Mid-Term 2024 Exam.pdf")).toBeInTheDocument();
    expect(screen.getByText("End-Term 2023 Exam.pdf")).toBeInTheDocument();
  });

  it("does not render course code on top in explore under course, but renders it on top in bookmarks/recent/downloads", () => {
    const file: SPFile = {
      id: "f-test",
      name: "Lecture Notes Unit 1.pdf",
      courseCode: "CS-201",
      type: "notes",
      year: 2024,
      s3Url: "",
      status: "approved",
      description: "",
      requestId: null,
    };

    // 1. In Explore under course (courseOnTop=false, default):
    // Name is the main header on top, no course code on top
    const { container: exploreContainer } = render(
      <FileTile file={file} isBookmarked={false} courseOnTop={false} />,
    );
    expect(exploreContainer.querySelector(".file-name")).toHaveTextContent("Lecture Notes Unit 1.pdf");
    expect(exploreContainer.querySelector(".file-course-top")).not.toBeInTheDocument();
    expect(exploreContainer.querySelector(".file-course")).not.toBeInTheDocument();

    // 2. In Bookmarks / Recent / Downloads (courseOnTop=true):
    // Course code is on top in bold (.file-course-top), filename is sub (.file-name-sub)
    const { container: multiCourseContainer } = render(
      <FileTile file={file} isBookmarked={true} courseOnTop={true} />,
    );
    expect(multiCourseContainer.querySelector(".file-course-top")).toHaveTextContent("CS-201");
    expect(multiCourseContainer.querySelector(".file-name-sub")).toHaveTextContent("Lecture Notes Unit 1.pdf");
  });
});

