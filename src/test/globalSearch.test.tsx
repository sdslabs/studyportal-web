import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { GlobalSearch } from "../components/nav/GlobalSearch";

const mockPush = vi.fn();
const mockSwitchTab = vi.fn();
const mockTogglePin = vi.fn().mockResolvedValue({ ok: true });
const mockSnackbar = vi.fn();

vi.mock("../navigation/StudyPortalMain", () => ({
  useDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: mockSwitchTab,
  }),
}));

vi.mock("../services/snackbar", () => ({
  useSPSnackbar: () => mockSnackbar,
}));

vi.mock("../store/store", () => ({
  useStore: () => ({
    pins: {
      status: "loaded",
      data: [{ id: "c-cs-8", courseCode: "CS-201", courseName: "Data Structures & Algorithms" }],
    },
    recentFiles: { status: "loaded", data: [] },
    bookmarks: { status: "loaded", data: [] },
    downloads: { status: "loaded", data: [] },
    togglePin: mockTogglePin,
  }),
}));

vi.mock("../api/remoteDataSource", () => ({
  remoteDataSource: {
    fetchBranches: vi.fn().mockResolvedValue([
      { id: "branch-cs", name: "CS", department: "Computer Science & Engineering" },
    ]),
    fetchCourses: vi.fn().mockResolvedValue([
      {
        id: "c-cs-8",
        courseCode: "CS-201",
        courseName: "Data Structures & Algorithms",
        semester: 3,
        component: "PCC",
      },
      {
        id: "c-cs-9",
        courseCode: "CS-202",
        courseName: "Discrete Mathematics",
        semester: 4,
        component: "PCC",
      },
    ]),
  },
}));

describe("GlobalSearch Pinning & Features", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows pinning and unpinning courses directly from search results", async () => {
    render(<GlobalSearch />);

    const input = screen.getByRole("textbox", { name: /search studyportal/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "CS" } });

    // Wait for courses to be rendered
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /pin cs-202/i })).toBeInTheDocument();
    });

    // CS-201 is in pinned list, so it has unpin button
    const unpinBtn = screen.getByRole("button", { name: /unpin cs-201/i });
    expect(unpinBtn).toBeInTheDocument();

    // CS-202 is not in pinned list, so it has pin button
    const pinBtn = screen.getByRole("button", { name: /pin cs-202/i });
    expect(pinBtn).toBeInTheDocument();

    // Click pin button on CS-202
    fireEvent.click(pinBtn);
    expect(mockTogglePin).toHaveBeenCalledWith("c-cs-9", true);
    await waitFor(() => {
      expect(mockSnackbar).toHaveBeenCalledWith("Pinned successfully");
    });
    // Navigation shouldn't be triggered when clicking pin
    expect(mockSwitchTab).not.toHaveBeenCalled();

    // Click unpin button on CS-201
    fireEvent.click(unpinBtn);
    expect(mockTogglePin).toHaveBeenCalledWith("c-cs-8", false);
    await waitFor(() => {
      expect(mockSnackbar).toHaveBeenCalledWith("Unpinned successfully");
    });
  });

  it("renders inline SVGs with currentColor for pin buttons", async () => {
    render(<GlobalSearch />);
    const input = screen.getByRole("textbox", { name: /search studyportal/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "CS" } });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /pin cs-202/i })).toBeInTheDocument();
    });

    // Pin button contains inline SVG with currentColor
    const pinBtn = screen.getByRole("button", { name: /pin cs-202/i });
    const svg = pinBtn.querySelector("svg");
    expect(svg).toBeInTheDocument();
    expect(svg?.getAttribute("fill")).toBe("currentColor");

    // Unpin button also contains inline SVG with currentColor
    const unpinBtn = screen.getByRole("button", { name: /unpin cs-201/i });
    const unpinSvg = unpinBtn.querySelector("svg");
    expect(unpinSvg).toBeInTheDocument();
    expect(unpinSvg?.getAttribute("fill")).toBe("currentColor");
  });
});

