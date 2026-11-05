import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthFeatureShowcase } from "../components/AuthFeatureShowcase";

vi.mock("../components/Cards", () => ({ CourseCard: () => <div>Course example</div>, SP_CARD_COLORS: ["blue", "red", "purple", "green"] }));
vi.mock("../components/FileTile", () => ({ FileTile: () => <div>File example</div> }));
vi.mock("../components/ProjectCard", () => ({ ProjectCard: () => <div>Project example</div> }));

let reduced = false;
let hidden = false;
beforeEach(() => {
  vi.useFakeTimers(); reduced = false; hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const advance = () => act(() => { vi.advanceTimersByTime(6500); });
const slide = () => screen.getByRole("group", { name: /of 3:/ });

it("cycles through every feature, wraps, and releases its timer on unmount", () => {
  const { unmount } = render(<AuthFeatureShowcase />);
  expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  advance(); expect(slide()).toHaveAttribute("aria-label", "2 of 3: Projects");
  advance(); expect(slide()).toHaveAttribute("aria-label", "3 of 3: Bookmarks");
  advance(); expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  unmount(); expect(vi.getTimerCount()).toBe(0);
});

it("supports arrow navigation, wraps in both directions, and keeps autoplay", () => {
  render(<AuthFeatureShowcase />);
  fireEvent.click(screen.getByRole("button", { name: "Previous feature" }));
  expect(slide()).toHaveAttribute("aria-label", "3 of 3: Bookmarks");
  fireEvent.click(screen.getByRole("button", { name: "Next feature" }));
  expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  fireEvent.click(screen.getByRole("button", { name: "Projects" }));
  expect(screen.getByRole("button", { name: "Projects" })).toHaveAttribute("aria-pressed", "true");
  advance(); expect(slide()).toHaveAttribute("aria-label", "3 of 3: Bookmarks");
});

it("pauses for pointer and keyboard interaction", () => {
  render(<AuthFeatureShowcase />);
  const carousel = screen.getByRole("region", { name: "StudyPortal features" });
  fireEvent.mouseEnter(carousel); advance();
  expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  fireEvent.mouseLeave(carousel); advance();
  expect(slide()).toHaveAttribute("aria-label", "2 of 3: Projects");
  const courses = screen.getByRole("button", { name: "Courses" });
  fireEvent.focus(courses); advance();
  expect(slide()).toHaveAttribute("aria-label", "2 of 3: Projects");
  fireEvent.blur(courses, { relatedTarget: document.body }); advance();
  expect(slide()).toHaveAttribute("aria-label", "3 of 3: Bookmarks");
});

it("starts static for reduced motion while retaining manual navigation", () => {
  reduced = true;
  render(<AuthFeatureShowcase />);
  advance(); expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  fireEvent.click(screen.getByRole("button", { name: "Projects" }));
  expect(slide()).toHaveAttribute("aria-label", "2 of 3: Projects");
});

it("stops advancing in a hidden tab and resumes when visible", () => {
  render(<AuthFeatureShowcase />);
  hidden = true; fireEvent(document, new Event("visibilitychange")); advance();
  expect(slide()).toHaveAttribute("aria-label", "1 of 3: Courses");
  hidden = false; fireEvent(document, new Event("visibilitychange")); advance();
  expect(slide()).toHaveAttribute("aria-label", "2 of 3: Projects");
});
