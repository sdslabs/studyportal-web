import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FileTabs } from "../components/FileTabs";
import { FileTile } from "../components/FileTile";
import { UploadPage } from "../pages/ProfilePages";
import { FilesListPage } from "../pages/ExplorePages";
import { remoteDataSource } from "../api/remoteDataSource";
import type { SPFile } from "../types";

const { pin, getPins, openProject } = vi.hoisted(() => ({
  pin: vi.fn().mockResolvedValue({ ok: true }), getPins: vi.fn(), openProject: vi.fn(),
}));
vi.mock("../navigation/StudyPortalMain", () => ({ useDestinationNav: () => ({ pop: vi.fn(), push: vi.fn() }) }));
vi.mock("../services/snackbar", () => ({ useSPSnackbar: () => vi.fn(), useDownloadSnackbar: () => ({}) }));
vi.mock("../components/uiHost", () => ({ useUIHost: () => ({ openPreview: vi.fn(), openSaveToProject: openProject }) }));
vi.mock("../store/store", async original => ({
  ...await original<typeof import("../store/store")>(),
  useStore: () => ({
    pins: { status: "loaded", data: [] }, bookmarks: { status: "loaded", data: [] },
    getPins, getBookmarks: vi.fn(), togglePin: pin,
  }),
}));
vi.mock("../components/nav/GlobalSearch", () => ({
  GlobalSearch: () => null,
  findCourseByCode: vi.fn().mockResolvedValue({ id: "course-408", courseCode: "DEL-408", courseName: "Design Futures" }),
}));

const files: SPFile[] = Array.from({ length: 6 }, (_, index) => ({
  id: `file-${index}`, name: `Lecture ${index + 1}.pdf`, courseCode: "DEL-408",
  s3Url: "", status: "approved", description: "Local fixture", type: "notes", requestId: null,
}));

describe("Course file workflows", () => {
  it("keeps matching files and the action menu mounted after the search field loses focus", async () => {
    render(<FileTabs screen="DEL-408" allFiles={files}
      buildTile={file => <FileTile file={file} isBookmarked={false} />} />);
    const search = screen.getByPlaceholderText("Search files in DEL-408");
    fireEvent.change(search, { target: { value: "Lecture 4" } });
    fireEvent.focus(search);
    fireEvent.blur(search);
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    await new Promise(resolve => setTimeout(resolve, 160));
    expect(screen.getByText("Lecture 4.pdf")).toBeInTheDocument();
    expect(screen.queryByText("Lecture 1.pdf")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save to Project" }));
    expect(openProject).toHaveBeenCalledWith(files[3]);
  });

  it("can pin the course from its open material page", async () => {
    vi.spyOn(remoteDataSource, "fetchFiles").mockResolvedValue(files);
    render(<FilesListPage courseCode="DEL-408" />);
    const button = await screen.findByRole("button", { name: "Pin course" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(pin).toHaveBeenCalledWith("course-408", true));
    expect(getPins).toHaveBeenCalled();
  });
  it("offers a submitted request after selecting its department and course", async () => {
    vi.spyOn(remoteDataSource, "fetchRequests").mockResolvedValue([
      { id: "request-1", courseCode: "DEL-408", description: "Please share workshop notes" },
    ]);
    vi.spyOn(remoteDataSource, "fetchBranches").mockResolvedValue([{ id: "department-1", name: "Design", department: "Design" }]);
    vi.spyOn(remoteDataSource, "fetchCourses").mockResolvedValue([
      { id: "course-408", courseCode: "DEL-408", courseName: "Design Futures", semester: 8 },
    ]);
    const { container } = render(<UploadPage />);
    await screen.findByRole("option", { name: "Design" });
    let selects = container.querySelectorAll("select");
    fireEvent.change(selects[0], { target: { value: "0" } });
    await screen.findByRole("option", { name: "DEL-408 (Design Futures)" });
    selects = container.querySelectorAll("select");
    fireEvent.change(selects[1], { target: { value: "0" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "DEL-408 Please share workshop notes" })).toBeInTheDocument());
    selects = container.querySelectorAll("select");
    fireEvent.change(selects[2], { target: { value: "request-1" } });
    expect(selects[2]).toHaveValue("request-1");
  });

});
