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
    userId: "user-1",
    kind: "upload",
  },
  {
    id: "act-2",
    name: "EE-201",
    type: "pyq",
    description: "Request for 2024 endsem exam paper",
    status: "pending",
    userId: "user-1",
    kind: "request",
  },
  {
    id: "act-3",
    name: "MA-101",
    type: "notes",
    description: "Approved tutorial notes",
    status: "approved",
    userId: "user-1",
    kind: "upload",
  },
  {
    id: "act-4",
    name: "CE-101",
    type: "other",
    description: "Report on broken download link",
    status: "approved",
    userId: "user-1",
    kind: "report",
  },
  {
    id: "act-5",
    name: "ME-301",
    type: "tutorial",
    description: "Low quality scan rejected by moderator",
    status: "rejected",
    userId: "user-1",
    kind: "upload",
  },
  {
    id: "act-6",
    name: "PH-101",
    type: "book",
    description: "Reported invalid copyright violation",
    status: "rejected",
    userId: "user-1",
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

    // Default tab is 'Pending'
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

    // Switch to 'All' tab
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    await waitFor(() => {
      expect(screen.getByText("CS-401")).toBeInTheDocument();
      expect(screen.getByText("EE-201")).toBeInTheDocument();
      expect(screen.getByText("MA-101")).toBeInTheDocument();
      expect(screen.getByText("CE-101")).toBeInTheDocument();
      expect(screen.getByText("ME-301")).toBeInTheDocument();
      expect(screen.getByText("PH-101")).toBeInTheDocument();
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
});
