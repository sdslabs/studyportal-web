import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PinnedSection } from "../components/HomeSections";
import { SeeAllPinnedPage } from "../pages/HomePages";
import { useBranchSuggestedCourses } from "../services/branchSuggestions";
import type { Course } from "../types";
const { store, nav } = vi.hoisted(() => ({
  store: {pins: {status: "loaded", data: [] as Course[]}, user: {status: "loaded", data: {email: "student@ma.iitr.ac.in"}}, getPins: vi.fn()},
  nav: {push: vi.fn(), pop: vi.fn(), switchTab: vi.fn()},
}));
vi.mock("../store/store", () => ({useStore: () => store}));
vi.mock("../navigation/StudyPortalMain", () => ({useDestinationNav: () => nav}));
vi.mock("../services/branchSuggestions", () => ({useBranchSuggestedCourses: vi.fn()}));
vi.mock("../components/Cards", () => ({CourseCard: ({course, pinned}: {course: Course; pinned: boolean}) => <div>{course.courseName}<button aria-label={`Pin ${course.courseCode}`} aria-pressed={pinned}>Pin</button></div>}));
const course = {id: "course-1", courseCode: "MAC-102", courseName: "Discrete Mathematics", semester: 2};
beforeEach(() => {vi.clearAllMocks(); store.pins.data = []; vi.mocked(useBranchSuggestedCourses).mockReturnValue({suggestedCourses: [course]} as ReturnType<typeof useBranchSuggestedCourses>);});
describe("Pinned and suggested courses", () => {
  it("shows suggested pins inside Pinned without an Explore all action", () => {
    render(<PinnedSection onTap={vi.fn()} />);
    expect(screen.getAllByText("Suggested pins")).toHaveLength(1);
    expect(screen.getByText("Pinned")).toBeInTheDocument();
    expect(screen.queryByText("No Pinned Courses")).not.toBeInTheDocument();
    expect(screen.getByText("Pinned").closest(".sp-box")).toBe(screen.getByText("Suggested pins").closest(".sp-box"));
    expect(screen.getByRole("button", {name: "See all"})).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: "Explore all"})).not.toBeInTheDocument();
  });
  it("hides all suggestions after pinning and shows them again after the last pin is removed", () => {
    const view = render(<PinnedSection onTap={vi.fn()} />);
    expect(screen.getByRole("region", {name: "Suggested pins"})).toBeInTheDocument();
    store.pins.data = [course]; view.rerender(<PinnedSection onTap={vi.fn()} />);
    expect(screen.queryByRole("region", {name: "Suggested pins"})).not.toBeInTheDocument();
    expect(screen.getAllByText("Discrete Mathematics")).toHaveLength(1);
    expect(screen.getByRole("button", {name: "See all"})).toBeInTheDocument();
    store.pins.data = []; view.rerender(<PinnedSection onTap={vi.fn()} />);
    expect(screen.getByRole("region", {name: "Suggested pins"})).toBeInTheDocument();
  });
  it("shows actual pins with See all and hides suggestions", () => {
    store.pins.data = [course]; const onTap = vi.fn();
    render(<PinnedSection onTap={onTap} />);
    expect(screen.getByText("Pinned")).toBeInTheDocument();
    expect(screen.queryByText("Suggested pins")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", {name: "Explore all"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "See all"})); expect(onTap).toHaveBeenCalled();
  });
  it("shows No pins here on the pinned page and never requests suggestions", () => {
    render(<SeeAllPinnedPage />);
    expect(screen.getByText("No pins here")).toBeInTheDocument();
    expect(useBranchSuggestedCourses).not.toHaveBeenCalled();
    expect(screen.queryByText("Discrete Mathematics")).not.toBeInTheDocument();
    expect(screen.queryByText("Suggested pins")).not.toBeInTheDocument();
  });
});
