import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FileTabs } from "../components/FileTabs";
import { RequestPage } from "../pages/ProfilePages";
import { TabNavigator } from "../navigation/StudyPortalMain";
import { remoteDataSource } from "../api/remoteDataSource";
import { SuccessDialog } from "../components/SPDialog";
import type { Branch, Course, SPFile } from "../types";

const mockPush = vi.fn();
const mockPop = vi.fn();
const mockSwitchTab = vi.fn();

vi.mock("../navigation/StudyPortalMain", async () => {
  const actual = await vi.importActual<any>("../navigation/StudyPortalMain");
  return {
    ...actual,
    useDestinationNav: () => ({
      push: mockPush,
      pop: mockPop,
      switchTab: mockSwitchTab,
    }),
  };
});

vi.mock("../services/snackbar", () => ({
  useSPSnackbar: () => vi.fn(),
}));

const mockFiles: SPFile[] = [
  {
    id: "f1",
    name: "Assignment 1",
    type: "tutorial",
    courseCode: "MAI-101",
    year: 2024,
    s3Url: "",
    status: "approved",
    description: "",
    requestId: null,
  },
  {
    id: "f2",
    name: "Assignment 2",
    type: "tutorial",
    courseCode: "MAI-101",
    year: 2024,
    s3Url: "",
    status: "approved",
    description: "",
    requestId: null,
  },
  {
    id: "f3",
    name: "Lecture Notes 1",
    type: "notes",
    courseCode: "MAI-101",
    year: 2024,
    s3Url: "",
    status: "approved",
    description: "",
    requestId: null,
  },
];

describe("Course-file search filter persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not hide file list or show request prompt when focusing an empty search input", () => {
    render(
      <FileTabs
        screen="MAI-101"
        allFiles={mockFiles}
        buildTile={(file) => <div key={file.id}>{file.name}</div>}
      />,
    );

    const input = screen.getByPlaceholderText("Search files in MAI-101");
    // Initially all files visible
    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.getByText("Assignment 2")).toBeInTheDocument();
    expect(screen.getByText("Lecture Notes 1")).toBeInTheDocument();
    expect(screen.queryByText(/Not able to find what you want\?/i)).not.toBeInTheDocument();

    // Focus on empty input
    fireEvent.focus(input);
    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.getByText("Assignment 2")).toBeInTheDocument();
    expect(screen.getByText("Lecture Notes 1")).toBeInTheDocument();
    expect(screen.queryByText(/Not able to find what you want\?/i)).not.toBeInTheDocument();
  });

  it("filters files matching query and maintains filter when focus leaves input (blur)", () => {
    render(
      <FileTabs
        screen="MAI-101"
        allFiles={mockFiles}
        buildTile={(file) => <div key={file.id}>{file.name}</div>}
      />,
    );

    // Select TUTs tab
    const tutsChip = screen.getByRole("button", { name: "TUTs" });
    fireEvent.click(tutsChip);

    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.getByText("Assignment 2")).toBeInTheDocument();
    expect(screen.queryByText("Lecture Notes 1")).not.toBeInTheDocument();

    const input = screen.getByPlaceholderText("Search files in MAI-101");
    // Enter matching query
    fireEvent.change(input, { target: { value: "Assignment 1" } });
    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.queryByText("Assignment 2")).not.toBeInTheDocument();

    // Blur input
    fireEvent.blur(input);
    // Matching result must remain consistent, not reset
    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.queryByText("Assignment 2")).not.toBeInTheDocument();
  });

  it("shows request prompt when query does not match and retains it on blur", () => {
    render(
      <FileTabs
        screen="MAI-101"
        allFiles={mockFiles}
        buildTile={(file) => <div key={file.id}>{file.name}</div>}
      />,
    );

    // Select TUTs tab
    const tutsChip = screen.getByRole("button", { name: "TUTs" });
    fireEvent.click(tutsChip);

    const input = screen.getByPlaceholderText("Search files in MAI-101");
    fireEvent.change(input, { target: { value: "zzqa_no_such_material" } });

    // Files disappear and Request prompt appears (without redundant duplicate empty card)
    expect(screen.queryByText("Assignment 1")).not.toBeInTheDocument();
    expect(screen.queryByText("Assignment 2")).not.toBeInTheDocument();
    expect(screen.queryByText(/No files matching/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Not able to find what you want\?/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Request files for MAI-101/i }),
    ).toBeInTheDocument();

    // Blur input
    fireEvent.blur(input);
    expect(screen.queryByText("Assignment 1")).not.toBeInTheDocument();
    expect(screen.queryByText(/No files matching/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Not able to find what you want\?/i)).toBeInTheDocument();
  });

  it("keeps matching files and action menu mounted on blur and allows clear", () => {
    render(
      <FileTabs
        screen="MAI-101"
        allFiles={mockFiles}
        buildTile={(file) => (
          <div key={file.id}>
            <span>{file.name}</span>
            <button aria-label={`Options for ${file.name}`}>More</button>
          </div>
        )}
      />,
    );

    const input = screen.getByPlaceholderText("Search files in MAI-101");
    fireEvent.change(input, { target: { value: "Assignment" } });

    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.getByText("Assignment 2")).toBeInTheDocument();
    expect(screen.queryByText("Lecture Notes 1")).not.toBeInTheDocument();

    fireEvent.blur(input);

    // Action button can be clicked without search collapsing
    const actionBtn = screen.getByRole("button", { name: "Options for Assignment 1" });
    expect(actionBtn).toBeInTheDocument();
    fireEvent.click(actionBtn);

    // Clear search button clears query and restores all files
    const clearBtn = screen.getByRole("button", { name: "Clear search" });
    fireEvent.click(clearBtn);

    expect(screen.getByText("Assignment 1")).toBeInTheDocument();
    expect(screen.getByText("Assignment 2")).toBeInTheDocument();
    expect(screen.getByText("Lecture Notes 1")).toBeInTheDocument();
  });
});

describe("Check Status navigation after request", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("navigates to activity page when clicking Check Status on request success", () => {
    const pushSpy = vi.spyOn(TabNavigator, "push");
    const onClose = vi.fn();

    render(
      <SuccessDialog
        title="File Request Complete"
        message="Our team will try to get the requested file ASAP"
        onClose={onClose}
        action={
          <button
            className="sp-text-btn"
            onClick={() => {
              onClose();
              TabNavigator.push({ type: "activity" });
            }}
          >
            Check Status
          </button>
        }
      />,
    );

    const checkStatusBtn = screen.getByRole("button", { name: /Check Status/i });
    expect(checkStatusBtn).toBeInTheDocument();
    fireEvent.click(checkStatusBtn);

    expect(onClose).toHaveBeenCalled();
    expect(pushSpy).toHaveBeenCalledWith({ type: "activity" });
  });
});

describe("Request form whitespace validation", () => {
  const mockBranches: Branch[] = [
    {
      id: "b-mac",
      name: "Mathematics and Computing",
      department: "Mathematics",
    },
  ];

  const mockCourses: Course[] = [
    {
      id: "c-mai101",
      courseCode: "MAI-101",
      courseName: "Linear Algebra",
      semester: 1,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(remoteDataSource, "fetchBranches").mockResolvedValue(mockBranches);
    vi.spyOn(remoteDataSource, "fetchCourses").mockResolvedValue(mockCourses);
  });

  it("keeps Submit disabled on empty description and displays error for whitespace-only description", async () => {
    const { container } = render(<RequestPage />);

    // Wait for branches to load
    await waitFor(() => {
      const selects = container.querySelectorAll("select");
      expect(selects[0]).toBeInTheDocument();
      expect(selects[0]?.options.length).toBeGreaterThan(1);
    });

    const selects = container.querySelectorAll("select");
    // Select Department "Mathematics and Computing"
    fireEvent.change(selects[0], { target: { value: "0" } });

    // Wait for courses to load and select Course
    await waitFor(() => {
      const updatedSelects = container.querySelectorAll("select");
      expect(updatedSelects[1]).not.toBeDisabled();
      expect(updatedSelects[1]?.options.length).toBeGreaterThan(1);
    });
    const updatedSelects = container.querySelectorAll("select");
    fireEvent.change(updatedSelects[1], { target: { value: "0" } });

    const submitBtn = screen.getByRole("button", { name: "Submit" });
    const textarea = screen.getByPlaceholderText(/Eg: Previous year quiz papers.../i);

    // 1. Empty description -> Submit disabled, no whitespace error
    expect(submitBtn).toBeDisabled();
    expect(screen.queryByText(/Description cannot be whitespace only/i)).not.toBeInTheDocument();

    // 2. Whitespace-only description "   " -> Submit remains disabled and error appears
    fireEvent.change(textarea, { target: { value: "   " } });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByText(/Description cannot be whitespace only/i)).toBeInTheDocument();

    // 3. Valid description -> Submit enabled and error disappears
    fireEvent.change(textarea, { target: { value: "Need tutorial solutions" } });
    expect(submitBtn).not.toBeDisabled();
    expect(screen.queryByText(/Description cannot be whitespace only/i)).not.toBeInTheDocument();
  });

  it("trims description before sending to API on submit", async () => {
    const sendFileRequestSpy = vi
      .spyOn(remoteDataSource, "sendFileRequest")
      .mockResolvedValueOnce("req-1");

    const { container } = render(<RequestPage />);

    // Select department
    await waitFor(() => {
      const selects = container.querySelectorAll("select");
      expect(selects[0]).toBeInTheDocument();
      expect(selects[0]?.options.length).toBeGreaterThan(1);
    });
    const selects = container.querySelectorAll("select");
    fireEvent.change(selects[0], { target: { value: "0" } });

    // Select course
    await waitFor(() => {
      const updatedSelects = container.querySelectorAll("select");
      expect(updatedSelects[1]).not.toBeDisabled();
      expect(updatedSelects[1]?.options.length).toBeGreaterThan(1);
    });
    const updatedSelects = container.querySelectorAll("select");
    fireEvent.change(updatedSelects[1], { target: { value: "0" } });

    const textarea = screen.getByPlaceholderText(/Eg: Previous year quiz papers.../i);
    // Enter text with leading and trailing spaces
    fireEvent.change(textarea, { target: { value: "  Need tutorial solutions  " } });

    const submitBtn = screen.getByRole("button", { name: "Submit" });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(sendFileRequestSpy).toHaveBeenCalledWith({
        name: "MAI-101",
        type: "notes",
        description: "Need tutorial solutions",
      });
    });
  });
});

