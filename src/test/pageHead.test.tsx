import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PageHead } from "../pages/HomePages";

// Mock the destination navigation hook
const mockPop = vi.fn();
vi.mock("../navigation/StudyPortalMain", () => ({
  useDestinationNav: () => ({
    push: vi.fn(),
    pop: mockPop,
    switchTab: vi.fn(),
  }),
}));

describe("PageHead (streamlined subpage header)", () => {
  it("renders a semantic h1 title and accessible back button", () => {
    render(<PageHead title="Activity" />);

    // Title is an accessible heading
    const heading = screen.getByRole("heading", { level: 1, name: "Activity" });
    expect(heading).toBeInTheDocument();

    // Back button is an accessible button
    const backBtn = screen.getByRole("button", { name: "Go back" });
    expect(backBtn).toBeInTheDocument();
  });

  it("calls nav.pop when clicking the back button", () => {
    mockPop.mockClear();
    render(<PageHead title="Recent files" />);

    const backBtn = screen.getByRole("button", { name: "Go back" });
    fireEvent.click(backBtn);

    expect(mockPop).toHaveBeenCalledTimes(1);
  });

  it("calls custom onBack callback if provided", () => {
    const customBack = vi.fn();
    render(<PageHead title="Custom Page" onBack={customBack} />);

    const backBtn = screen.getByRole("button", { name: "Go back" });
    fireEvent.click(backBtn);

    expect(customBack).toHaveBeenCalledTimes(1);
  });

  it("does NOT render misleading breadcrumbs like 'Home / Profile / Activity'", () => {
    render(<PageHead title="Activity" trail={["Profile", "Activity"]} />);

    // No fake breadcrumb links
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
    // Subtitle displays context hierarchy cleanly
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument();
  });
});
