import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ActivityPage } from "../pages/ProfilePages";
import { remoteDataSource } from "../api/remoteDataSource";
import type { SPActivity } from "../types";

// Mock the destination navigation hook
vi.mock("../navigation/StudyPortalMain", () => ({
  useDestinationNav: () => ({
    push: vi.fn(),
    pop: vi.fn(),
    switchTab: vi.fn(),
  }),
}));

const mockActivities: SPActivity[] = [
  {
    id: "act-1",
    name: "CS-401",
    type: "notes",
    description: "Lecture notes on regression",
    status: "pending",
    isSelf: true,
    userName: "You",
    kind: "upload",
  },
  {
    id: "act-2",
    name: "EE-201",
    type: "pyq",
    description: "Request for 2024 endsem exam paper",
    status: "pending",
    isSelf: true,
    userName: "You",
    kind: "request",
  },
  {
    id: "act-3",
    name: "MA-101",
    type: "notes",
    description: "Approved tutorial notes",
    status: "approved",
    isSelf: true,
    userName: "You",
    kind: "upload",
  },
  {
    id: "act-4",
    name: "CE-101",
    type: "other",
    description: "Report on broken download link",
    status: "approved",
    isSelf: true,
    userName: "You",
    kind: "report",
  },
  {
    id: "act-5",
    name: "ME-301",
    type: "tutorial",
    description: "Low quality scan rejected by moderator",
    status: "rejected",
    isSelf: true,
    userName: "You",
    kind: "upload",
  },
  {
    id: "act-6",
    name: "PH-101",
    type: "book",
    description: "Reported invalid copyright violation",
    status: "rejected",
    isSelf: true,
    userName: "You",
    kind: "report",
  },
];

describe("ActivityPage UX and Feature Suite", () => {
  it("renders pure Activity heading without 'PROFILE' eyebrow on top", async () => {
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValueOnce(mockActivities);

    const { container } = render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument();
    });

    // Verify there is no 'PROFILE' subtitle or eyebrow rendered above Activity
    expect(container.querySelector(".sp-pagehead-subtitle")).not.toBeInTheDocument();
    expect(screen.queryByText("PROFILE")).not.toBeInTheDocument();
  });

  it("renders segmented filter with All, Pending, Approved, and Rejected states", async () => {
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValueOnce(mockActivities);

    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: "All" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Pending" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Approved" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Rejected" })).toBeInTheDocument();
    });
  });

  it("filters correctly by Pending, Approved, and Rejected tabs", async () => {
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue(mockActivities);

    render(<ActivityPage />);

    // Default tab is 'All'
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByText("CS-401")).toBeInTheDocument();
      expect(screen.getByText("EE-201")).toBeInTheDocument();
      expect(screen.getByText("MA-101")).toBeInTheDocument();
      expect(screen.getByText("CE-101")).toBeInTheDocument();
      expect(screen.getByText("ME-301")).toBeInTheDocument();
      expect(screen.getByText("PH-101")).toBeInTheDocument();
    });

    // Switch to 'Pending' tab
    fireEvent.click(screen.getByRole("tab", { name: "Pending" }));
    await waitFor(() => {
      expect(screen.getByText("CS-401")).toBeInTheDocument();
      expect(screen.getByText("EE-201")).toBeInTheDocument();
      expect(screen.queryByText("MA-101")).not.toBeInTheDocument();
      expect(screen.queryByText("ME-301")).not.toBeInTheDocument();
    });

    // Switch to 'Approved' tab
    fireEvent.click(screen.getByRole("tab", { name: "Approved" }));
    await waitFor(() => {
      expect(screen.getByText("MA-101")).toBeInTheDocument();
      expect(screen.getByText("CE-101")).toBeInTheDocument();
      expect(screen.queryByText("CS-401")).not.toBeInTheDocument();
      expect(screen.queryByText("ME-301")).not.toBeInTheDocument();
    });

    // Switch to 'Rejected' tab
    fireEvent.click(screen.getByRole("tab", { name: "Rejected" }));
    await waitFor(() => {
      expect(screen.getByText("ME-301")).toBeInTheDocument();
      expect(screen.getByText("PH-101")).toBeInTheDocument();
      expect(screen.queryByText("CS-401")).not.toBeInTheDocument();
      expect(screen.queryByText("MA-101")).not.toBeInTheDocument();
    });
  });

  it("displays explicit kind tags (Upload, Request, Report) with proper classes on each activity card", async () => {
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue(mockActivities);

    const { container } = render(<ActivityPage />);

    // Click 'All' to check all cards at once
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: "All" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("tab", { name: "All" }));

    await waitFor(() => {
      expect(screen.getByText("CS-401")).toBeInTheDocument();
    });

    // Check kind badges exist and are rendered
    const uploadBadges = container.querySelectorAll(".sp-kind-badge.kind-upload");
    const requestBadges = container.querySelectorAll(".sp-kind-badge.kind-request");
    const reportBadges = container.querySelectorAll(".sp-kind-badge.kind-report");

    expect(uploadBadges.length).toBe(3); // CS-401, MA-101, ME-301
    expect(requestBadges.length).toBe(1); // EE-201
    expect(reportBadges.length).toBe(2); // CE-101, PH-101

    // Check text contents
    expect(uploadBadges[0]).toHaveTextContent("Upload");
    expect(requestBadges[0]).toHaveTextContent("Request");
    expect(reportBadges[0]).toHaveTextContent("Report");
  });

  it("defaults to 'My Activity' scope and toggles to 'All Activity'", async () => {
    const mixedActivities: SPActivity[] = [
      {
        id: "mine-1",
        name: "CS-101",
        type: "notes",
        description: "My personal notes",
        status: "pending",
        isSelf: true,
        userName: "You",
        kind: "upload",
      },
      {
        id: "peer-1",
        name: "EE-101",
        type: "pyq",
        description: "Peer question paper",
        status: "pending",
        isSelf: false,
        userName: "Rohan Gupta",
        kind: "upload",
      },
    ];

    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue(mixedActivities);

    render(<ActivityPage />);

    // Scope segmented buttons exist
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: "My Activity" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "All Activity" })).toBeInTheDocument();
    });

    // Default is 'My Activity'
    expect(screen.getByRole("tab", { name: "My Activity" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "All Activity" })).toHaveAttribute("aria-selected", "false");

    // Only my activity is shown initially
    expect(screen.getByText("CS-101")).toBeInTheDocument();
    expect(screen.queryByText("EE-101")).not.toBeInTheDocument();

    // Check submitter attribution
    expect(screen.getByText("You")).toBeInTheDocument();

    // Switch to 'All Activity'
    fireEvent.click(screen.getByRole("tab", { name: "All Activity" }));

    await waitFor(() => {
      expect(screen.getByText("CS-101")).toBeInTheDocument();
      expect(screen.getByText("EE-101")).toBeInTheDocument();
      expect(screen.getByText("Rohan Gupta")).toBeInTheDocument();
    });
  });

  it("renders standard PageHead with back navigation and no modal close button", async () => {
    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue(mockActivities);

    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument();
    });

    // Back button exists (replicates mobile and matches web subpages)
    expect(screen.getByRole("button", { name: "Go back" })).toBeInTheDocument();

    // No modal cross / close button
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });

  it("sorts activities chronologically with latest first", async () => {
    const timeActivities: SPActivity[] = [
      {
        id: "old-1",
        name: "Older Activity",
        type: "notes",
        description: "Submitted 2 days ago",
        status: "pending",
        isSelf: true,
        userName: "You",
        kind: "upload",
        createdAt: "2026-10-20T10:00:00Z",
      },
      {
        id: "new-1",
        name: "Latest Activity",
        type: "notes",
        description: "Submitted 1 hour ago",
        status: "pending",
        isSelf: true,
        userName: "You",
        kind: "upload",
        createdAt: "2026-10-22T10:00:00Z",
      },
      {
        id: "mid-1",
        name: "Middle Activity",
        type: "notes",
        description: "Submitted yesterday",
        status: "pending",
        isSelf: true,
        userName: "You",
        kind: "upload",
        createdAt: "2026-10-21T10:00:00Z",
      },
    ];

    vi.spyOn(remoteDataSource, "getActivities").mockResolvedValue(timeActivities);
    const { container } = render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByText("Latest Activity")).toBeInTheDocument();
    });

    const cardNames = Array.from(container.querySelectorAll(".sp-activity-card .name")).map(
      (el) => el.textContent,
    );
    expect(cardNames).toEqual(["Latest Activity", "Middle Activity", "Older Activity"]);
  });
});

