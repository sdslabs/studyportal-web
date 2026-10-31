import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FileTile } from "../components/FileTile";
import { StoreProvider } from "../store/store";
import { SnackbarProvider } from "../services/snackbar";
import { UIHostContext } from "../components/uiHost";
import type { SPFile } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";

const mockFile: SPFile = {
  id: "00000000-0000-0000-0000-000000000101",
  name: "Lecture_Notes_1.pdf",
  courseCode: "CS-201",
  s3Url: "",
  status: "approved",
  description: "Algorithms notes",
  type: "notes",
  year: 2024,
  likesCount: 5,
  likedByMe: false,
  requestId: null,
};

import { AuthProvider } from "../auth/AuthContext";
import { authDataSource } from "../auth/authDataSource";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-jwt-token");
  vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    googleId: "test-google-id",
    avatar: "",
    isAdmin: false,
  });
});

function renderFileTile(file: SPFile = mockFile, isBookmarked = false, bookmarkReady = true) {
  const uiHostValue = {
    openPreview: vi.fn(),
    openReportSheet: vi.fn(),
    openSaveToProject: vi.fn(),
    showSuccess: vi.fn(),
    showLogoutDialog: vi.fn(),
  };

  return render(
    <AuthProvider>
      <SnackbarProvider>
        <StoreProvider>
          <UIHostContext.Provider value={uiHostValue}>
            <FileTile file={file} isBookmarked={isBookmarked} bookmarkReady={bookmarkReady} />
          </UIHostContext.Provider>
        </StoreProvider>
      </SnackbarProvider>
    </AuthProvider>,
  );
}

describe("FileTile Likes", () => {
  it("bookmarks from the action row without opening the overflow menu", async () => {
    const save = vi.spyOn(remoteDataSource, "addBookmark").mockResolvedValue();
    vi.spyOn(remoteDataSource, "fetchBookmarks").mockResolvedValue([mockFile]);
    renderFileTile();
    await waitFor(() => expect(authDataSource.getCurrentUser).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", {name: "Bookmark"}));
    await waitFor(() => expect(save).toHaveBeenCalledWith(mockFile.id));
    expect(document.querySelector(".sp-popup-menu")).toBeNull();
  });
  it("can remove an existing bookmark and disables the action while bookmarks load", async () => {
    const remove = vi.spyOn(remoteDataSource, "removeBookmark").mockResolvedValue();
    vi.spyOn(remoteDataSource, "fetchBookmarks").mockResolvedValue([]);
    const view = renderFileTile(mockFile, true);
    expect(screen.getByRole("button", {name: "Remove bookmark"})).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(authDataSource.getCurrentUser).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", {name: "Remove bookmark"}));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(mockFile.id));
    view.unmount();
    renderFileTile(mockFile, false, false);
    expect(screen.getByRole("button", {name: "Bookmark"})).toBeDisabled();
  });

  it("renders like button with initial count", () => {
    renderFileTile();
    const likeBtn = screen.getByRole("button", { name: "Like" });
    expect(likeBtn).toBeDefined();
    expect(screen.getByText("5")).toBeDefined();
  });

  it("renders liked state correctly when file is already liked", () => {
    renderFileTile({ ...mockFile, likedByMe: true, likesCount: 10 });
    const likedBtn = screen.getByRole("button", { name: "Liked" });
    expect(likedBtn).toBeDefined();
    expect(likedBtn.className).toContain("liked");
    expect(screen.getByText("10")).toBeDefined();
  });

  it("optimistically toggles like and updates count on click", async () => {
    renderFileTile();
    const likeBtn = screen.getByRole("button", { name: "Like" });

    // Initial count is 5
    expect(screen.getByText("5")).toBeDefined();

    // Click like
    fireEvent.click(likeBtn);

    // Optimistic count becomes 6
    await waitFor(() => {
      expect(screen.getByText("6")).toBeDefined();
    });
  });

  it("optimistically toggles like and rolls back if API fails", async () => {
    vi.spyOn(remoteDataSource, "toggleLike").mockRejectedValue(new Error("Network failed"));
    renderFileTile();
    const likeBtn = screen.getByRole("button", { name: "Like" });
    expect(screen.getByText("5")).toBeDefined();

    fireEvent.click(likeBtn);

    // Optimistically becomes 6
    await waitFor(() => {
      expect(screen.getByText("6")).toBeDefined();
    });

    // Reverts back to 5 after error
    await waitFor(() => {
      expect(screen.getByText("5")).toBeDefined();
    });
  });

  it("syncs with response likes_count when API resolves", async () => {
    vi.spyOn(remoteDataSource, "toggleLike").mockResolvedValue({
      action: "liked",
      likesCount: 15,
      likedByMe: true,
    });
    renderFileTile();
    const likeBtn = await screen.findByRole("button", { name: "Like" });
    expect(screen.getByText("5")).toBeDefined();

    await waitFor(() => {
      expect(authDataSource.checkAuth).toHaveBeenCalled();
    });

    fireEvent.click(likeBtn);

    await waitFor(() => {
      expect(screen.getByText("15")).toBeDefined();
    });
  });

  it("does not include like in the 3-dots popup menu since it is on the tile", () => {
    renderFileTile();
    const dotsBtn = screen.getByRole("button", { name: "More options" });
    fireEvent.click(dotsBtn);
    const popup = document.querySelector(".sp-popup-menu");
    expect(popup).toBeInTheDocument();
    expect(popup?.textContent).not.toContain("Like");
    expect(popup?.textContent).not.toContain("Bookmark");
    expect(screen.getByRole("button", { name: "Bookmark" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save to Project" })).toBeInTheDocument();
  });

  it("updates UI in other sections when clicking like on one file instance", async () => {
    vi.spyOn(remoteDataSource, "toggleLike").mockResolvedValue({
      action: "liked",
      likesCount: 6,
      likedByMe: true,
    });

    const uiHostValue = {
      openPreview: vi.fn(),
      openReportSheet: vi.fn(),
      openSaveToProject: vi.fn(),
      showSuccess: vi.fn(),
      showLogoutDialog: vi.fn(),
    };

    render(
      <AuthProvider>
        <SnackbarProvider>
          <StoreProvider>
            <UIHostContext.Provider value={uiHostValue}>
              <div data-testid="section-recents">
                <FileTile file={mockFile} isBookmarked={false} bookmarkReady={true} />
              </div>
              <div data-testid="section-bookmarks">
                <FileTile file={mockFile} isBookmarked={true} bookmarkReady={true} />
              </div>
            </UIHostContext.Provider>
          </StoreProvider>
        </SnackbarProvider>
      </AuthProvider>,
    );

    const recentsTile = screen.getByTestId("section-recents");
    const bookmarksTile = screen.getByTestId("section-bookmarks");

    expect(recentsTile.textContent).toContain("5");
    expect(bookmarksTile.textContent).toContain("5");

    const likeBtn = recentsTile.querySelector("button[title='Like']") as HTMLButtonElement;
    expect(likeBtn).toBeDefined();

    fireEvent.click(likeBtn);

    await waitFor(() => {
      expect(recentsTile.textContent).toContain("6");
      expect(bookmarksTile.textContent).toContain("6");
      expect(bookmarksTile.querySelector("button[title='Liked']")).toBeDefined();
    });
  });
});
