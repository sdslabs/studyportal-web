import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ProjectCard, NewProjectCard } from "../components/ProjectCard";
import { SaveToProjectModal } from "../components/SaveToProjectModal";
import { ShareProjectModal } from "../components/ShareProjectModal";
import { DeleteProjectModal } from "../components/DeleteProjectModal";
import { ProjectsListPage, ProjectDetailPage, SharedProjectPage } from "../pages/ProjectsPages";
import { StoreProvider } from "../store/store";
import { SnackbarProvider } from "../services/snackbar";
import { AuthProvider } from "../auth/AuthContext";
import { UIHostContext, type UIHostValue } from "../components/uiHost";
import type { SPProject, SPFile } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";
import { isNavState, urlFor } from "../navigation/spRouter";
import { ProjectsHomeSection } from "../components/HomeSections";
import { authDataSource } from "../auth/authDataSource";
import { ServerException } from "../api/client";

// Exercise retained sharing behavior for a future rollout.
vi.mock("../featureFlags", () => ({ PROJECT_SHARING_ENABLED: true }));

const mockPush = vi.fn();
const mockPop = vi.fn();
const mockSwitchTab = vi.fn();

vi.mock("../navigation/StudyPortalMain", () => ({
  useDestinationNav: () => ({
    push: mockPush,
    pop: mockPop,
    switchTab: mockSwitchTab,
  }),
}));

const mockUIHost: UIHostValue = {
  openReportSheet: vi.fn(),
  openPreview: vi.fn(),
  openSaveToProject: vi.fn(),
  showSuccess: vi.fn(),
  showLogoutDialog: vi.fn(),
};

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <AuthProvider>
      <SnackbarProvider>
        <StoreProvider>
          <UIHostContext.Provider value={mockUIHost}>
            {ui}
          </UIHostContext.Provider>
        </StoreProvider>
      </SnackbarProvider>
    </AuthProvider>,
  );
}

describe("Projects Feature", () => {
  const dummyFile: SPFile = {
    id: "file-101",
    name: "Macroeconomics Notes Chapter 4",
    type: "notes",
    status: "approved",
    description: "Lecture slides and notes",
    year: 2024,
    courseCode: "ECO101",
    s3Url: "https://example.com/file.pdf",
    requestId: null,
    likesCount: 5,
    likedByMe: true,
  };

  const dummyProject: SPProject = {
    id: "proj-1",
    name: "Mid terms eco",
    description: "All files needed for midterms",
    isPublic: false,
    shareToken: null,
    fileCount: 3,
    files: [dummyFile],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("ProjectCard and NewProjectCard", () => {
    it("renders project details and triggers onClick", () => {
      const handleClick = vi.fn();
      render(
        <ProjectCard
          project={dummyProject}
          onClick={handleClick}
        />,
      );

      expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
      expect(screen.getByText("All files needed for midterms")).toBeInTheDocument();
      expect(screen.queryByText("3 files")).not.toBeInTheDocument();
      expect(screen.getByTitle("Private project")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Mid terms eco"));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("opens popup menu on three dots click and triggers actions", () => {
      const handleShare = vi.fn();
      render(
        <ProjectCard
          project={dummyProject}
          onClick={vi.fn()}
          onShare={handleShare}
        />,
      );

      const dotsBtn = screen.getByRole("button", { name: /project actions/i });
      fireEvent.click(dotsBtn);

      expect(screen.getByText("Share link...")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Share link..."));
      expect(handleShare).toHaveBeenCalledWith(dummyProject);
    });

    it("triggers onEdit and onDelete options without triggering parent card onClick on mobile tap", () => {
      const handleCardClick = vi.fn();
      const handleEdit = vi.fn();
      const handleDelete = vi.fn();

      render(
        <ProjectCard
          project={dummyProject}
          onClick={handleCardClick}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />,
      );

      const dotsBtn = screen.getByRole("button", { name: /project actions/i });
      fireEvent.touchStart(dotsBtn);
      fireEvent.click(dotsBtn);

      expect(handleCardClick).not.toHaveBeenCalled();
      expect(screen.getByText("Edit details")).toBeInTheDocument();
      expect(screen.getByText("Delete project")).toBeInTheDocument();

      const editBtn = screen.getByText("Edit details").closest("button")!;
      fireEvent.touchStart(editBtn);
      fireEvent.click(editBtn);

      expect(handleEdit).toHaveBeenCalledWith(dummyProject);
      expect(handleCardClick).not.toHaveBeenCalled();
    });

    it("tracks scroll events dynamically when popup menu is open", () => {
      render(
        <ProjectCard
          project={dummyProject}
          onClick={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const dotsBtn = screen.getByRole("button", { name: /project actions/i });
      fireEvent.click(dotsBtn);

      const menu = document.querySelector(".sp-popup-menu") as HTMLElement;
      expect(menu).toBeInTheDocument();

      // Fire scroll event on window
      fireEvent.scroll(window);
      expect(menu).toBeInTheDocument();
    });

    it("renders shared badge when project is public", () => {
      render(
        <ProjectCard
          project={{ ...dummyProject, isPublic: true, shareToken: "token123" }}
          onClick={vi.fn()}
        />,
      );

      expect(screen.getByTitle("Public read-only link active")).toBeInTheDocument();
      expect(screen.getByLabelText("Shared link active")).toBeInTheDocument();
    });

    it("does not leak or display shareToken in the card UI", () => {
      const { container } = render(
        <ProjectCard
          project={{ ...dummyProject, isPublic: true, shareToken: "super-secret-token-xyz-123" }}
          onClick={vi.fn()}
        />,
      );

      expect(container.textContent).not.toContain("super-secret-token-xyz-123");
      expect(screen.queryByText(/super-secret-token-xyz-123/i)).not.toBeInTheDocument();
    });

    it("renders NewProjectCard and handles click", () => {
      const handleNew = vi.fn();
      render(<NewProjectCard onClick={handleNew} />);

      expect(screen.getByText("Create New Project")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Create New Project"));
      expect(handleNew).toHaveBeenCalledTimes(1);
    });

    it("opens the create dialog directly from Home and cancels without navigating", async () => {
      vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-token");
      vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
        id: "u1", name: "Test User", email: "test@example.com", googleId: "test", avatar: "", isAdmin: false,
      });
      vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([]);
      renderWithProviders(<ProjectsHomeSection />);
      fireEvent.click(await screen.findByRole("button", { name: /create a project/i }));
      expect(screen.getByRole("dialog", { name: "Create New Project" })).toBeInTheDocument();
      expect(screen.getByLabelText("Project Title *")).toHaveFocus();
      expect(mockPush).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("creates a project from Home and refreshes its collection and navigates to it", async () => {
      vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-token");
      vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
        id: "u1", name: "Test User", email: "test@example.com", googleId: "test", avatar: "", isAdmin: false,
      });
      vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValueOnce([]).mockResolvedValue([dummyProject]);
      const create = vi.spyOn(remoteDataSource, "createProject").mockResolvedValue(dummyProject);
      renderWithProviders(<ProjectsHomeSection />);
      fireEvent.click(await screen.findByRole("button", { name: /create a project/i }));
      fireEvent.change(screen.getByLabelText("Project Title *"), { target: { value: dummyProject.name } });
      fireEvent.click(screen.getByRole("button", { name: "Create Project" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(create).toHaveBeenCalledWith(dummyProject.name, undefined);
      expect(await screen.findByText(dummyProject.name)).toBeInTheDocument();
      expect(mockPush).toHaveBeenCalledWith({ type: "projectDetail", projectId: dummyProject.id });
    });

    it("renders See all in ProjectsHomeSection and navigates to projects", async () => {
      vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-token");
      vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
        id: "u1",
        name: "Test User",
        email: "test@example.com",
        googleId: "test",
        avatar: "",
        isAdmin: false,
      });
      vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([dummyProject]);

      renderWithProviders(<ProjectsHomeSection />);

      await waitFor(() => {
        expect(screen.getByText("Projects & Collections")).toBeInTheDocument();
        expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
        expect(screen.getByText("See all")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("See all"));
      expect(mockSwitchTab).toHaveBeenCalledWith(2);
    });
  });

  describe("SaveToProjectModal", () => {
    it("loads project memberships and allows toggling file inclusion", async () => {
      vi.spyOn(remoteDataSource, "fetchFileProjectMemberships").mockResolvedValue([
        { id: "proj-1", name: "Mid terms eco", inProject: false },
        { id: "proj-2", name: "CS201 Algorithms", inProject: true },
      ]);
      const addFileSpy = vi.spyOn(remoteDataSource, "addFileToProject").mockResolvedValue();
      const removeFileSpy = vi.spyOn(remoteDataSource, "removeFileFromProject").mockResolvedValue();

      renderWithProviders(
        <SaveToProjectModal file={dummyFile} onClose={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
        expect(screen.getByText("CS201 Algorithms")).toBeInTheDocument();
      });

      // Click on Mid terms eco to add file
      const ecoCheckbox = screen.getAllByRole("checkbox")[0];
      expect(ecoCheckbox).not.toBeChecked();

      fireEvent.click(ecoCheckbox);

      await waitFor(() => {
        expect(addFileSpy).toHaveBeenCalledWith("proj-1", "file-101");
      });

      // Click on CS201 Algorithms to remove file
      const csCheckbox = screen.getAllByRole("checkbox")[1];
      expect(csCheckbox).toBeChecked();

      fireEvent.click(csCheckbox);

      await waitFor(() => {
        expect(removeFileSpy).toHaveBeenCalledWith("proj-2", "file-101");
      });
    });

    it("supports creating a new project inline and automatically saving file", async () => {
      vi.spyOn(remoteDataSource, "fetchFileProjectMemberships").mockResolvedValue([]);
      const createProjSpy = vi.spyOn(remoteDataSource, "createProject").mockResolvedValue({
        id: "proj-new",
        name: "Bioengineering Exam",
        isPublic: false,
      });
      const addFileSpy = vi.spyOn(remoteDataSource, "addFileToProject").mockResolvedValue();

      renderWithProviders(
        <SaveToProjectModal file={dummyFile} onClose={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText(/create new project/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText(/create new project/i));

      const input = screen.getByPlaceholderText(/project title/i);
      fireEvent.change(input, { target: { value: "Bioengineering Exam" } });

      fireEvent.click(screen.getByRole("button", { name: /create & save/i }));

      await waitFor(() => {
        expect(createProjSpy).toHaveBeenCalledWith("Bioengineering Exam");
        expect(addFileSpy).toHaveBeenCalledWith("proj-new", "file-101");
      });
    });

    it("handles 422 project full error specifically when adding a file to a 200-files project", async () => {
      vi.spyOn(remoteDataSource, "fetchFileProjectMemberships").mockResolvedValue([
        { id: "proj-full", name: "Heavy Project", inProject: false },
      ]);
      vi.spyOn(remoteDataSource, "addFileToProject").mockRejectedValue(
        new ServerException("Project is full (max 200 files)", 422),
      );

      renderWithProviders(
        <SaveToProjectModal file={dummyFile} onClose={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Heavy Project")).toBeInTheDocument();
      });

      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).not.toBeChecked();

      fireEvent.click(checkbox);

      await waitFor(() => {
        expect(
          screen.getByText(/This project is full \(max 200 files\)\. Remove some files or create a new project/i),
        ).toBeInTheDocument();
      });

      // Verify optimistic update was rolled back
      expect(checkbox).not.toBeChecked();
    });

    it("displays inline field error when creating a project fails with 422 changeset errors", async () => {
      vi.spyOn(remoteDataSource, "fetchFileProjectMemberships").mockResolvedValue([]);
      vi.spyOn(remoteDataSource, "createProject").mockRejectedValue(
        new ServerException("name: can't be blank", 422, { name: ["can't be blank"] }),
      );

      renderWithProviders(
        <SaveToProjectModal file={dummyFile} onClose={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText(/create new project/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText(/create new project/i));

      const input = screen.getByPlaceholderText(/project title/i);
      fireEvent.change(input, { target: { value: "Invalid Project" } });

      // Trigger form submit
      fireEvent.click(screen.getByRole("button", { name: /create & save/i }));

      // Wait for inline field error
      await waitFor(() => {
        expect(screen.getByText("can't be blank")).toBeInTheDocument();
      });
      expect(document.querySelector(".sp-field-error")).toBeInTheDocument();
    });
  });

  describe("ShareProjectModal", () => {
    it("generates a public share link and supports revoking", async () => {
      const enableSpy = vi.spyOn(remoteDataSource, "enableProjectShare").mockResolvedValue({
        isPublic: true,
        shareToken: "token_abc123",
      });
      const disableSpy = vi.spyOn(remoteDataSource, "disableProjectShare").mockResolvedValue();
      const onUpdate = vi.fn();

      renderWithProviders(
        <ShareProjectModal
          project={dummyProject}
          onClose={vi.fn()}
          onUpdate={onUpdate}
        />,
      );

      expect(screen.getByText("This project is currently private")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /create shareable link/i }));

      await waitFor(() => {
        expect(enableSpy).toHaveBeenCalledWith("proj-1");
        expect(onUpdate).toHaveBeenCalledWith(
          expect.objectContaining({ isPublic: true, shareToken: "token_abc123" }),
        );
      });
    });
  });

  describe("ProjectDetailPage", () => {
    it("does not render an Add files button in ProjectDetailPage", async () => {
      vi.spyOn(remoteDataSource, "fetchProject").mockResolvedValue(dummyProject);
      renderWithProviders(<ProjectDetailPage projectId="proj-1" />);
      await screen.findByText("Mid terms eco");
      expect(screen.queryByRole("button", { name: "Add files" })).not.toBeInTheDocument();
    });

    it("renders project files in a grid with course badges", async () => {
      vi.spyOn(remoteDataSource, "fetchProject").mockResolvedValue({
        id: "proj-1",
        name: "Mid terms eco",
        description: "Prep files",
        isPublic: false,
        files: [
          dummyFile,
          {
            id: "file-102",
            name: "Microeconomics Tutorial 1",
            type: "tutorial",
            status: "approved",
            description: "Practice questions",
            courseCode: "ECO102",
            s3Url: "https://example.com/file2.pdf",
            requestId: null,
            likesCount: 1,
            likedByMe: false,
          },
        ],
      });

      renderWithProviders(<ProjectDetailPage projectId="proj-1" />);

      await waitFor(() => {
        expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
        expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();
        expect(screen.getByText("Microeconomics Tutorial 1")).toBeInTheDocument();
      });

      expect(screen.getByText("ECO101")).toBeInTheDocument();
      expect(screen.getByText("ECO102")).toBeInTheDocument();
    });

    it("supports multi-select file type filters, course dropdown, and search", async () => {
      vi.spyOn(remoteDataSource, "fetchProject").mockResolvedValue({
        id: "proj-1",
        name: "Mid terms eco",
        description: "Prep files",
        isPublic: false,
        files: [
          dummyFile, // ECO101, notes
          {
            id: "file-102",
            name: "Microeconomics Tutorial 1",
            type: "tutorial",
            status: "approved",
            description: "Practice questions",
            courseCode: "ECO102",
            s3Url: "https://example.com/file2.pdf",
            requestId: null,
            likesCount: 1,
            likedByMe: false,
          },
          {
            id: "file-103",
            name: "2023 EndSem Exam Paper",
            type: "pyq",
            status: "approved",
            description: "Previous year exam questions",
            courseCode: "ECO101",
            s3Url: "https://example.com/file3.pdf",
            requestId: null,
            likesCount: 3,
            likedByMe: false,
          },
        ],
      });

      renderWithProviders(<ProjectDetailPage projectId="proj-1" />);

      await waitFor(() => {
        expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();
        expect(screen.getByText("Microeconomics Tutorial 1")).toBeInTheDocument();
        expect(screen.getByText("2023 EndSem Exam Paper")).toBeInTheDocument();
      });

      // 1. Filter by single type (Notes chip)
      const notesChip = screen.getByRole("button", { name: "Notes" });
      fireEvent.click(notesChip);

      expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();
      expect(screen.queryByText("Microeconomics Tutorial 1")).not.toBeInTheDocument();
      expect(screen.queryByText("2023 EndSem Exam Paper")).not.toBeInTheDocument();

      // 2. Single-select: selecting TUTs chip switches filter to TUTs only
      const tutsChip = screen.getByRole("button", { name: "TUTs" });
      fireEvent.click(tutsChip);

      expect(screen.queryByText("Macroeconomics Notes Chapter 4")).not.toBeInTheDocument();
      expect(screen.getByText("Microeconomics Tutorial 1")).toBeInTheDocument();
      expect(screen.queryByText("2023 EndSem Exam Paper")).not.toBeInTheDocument();

      // 3. Reset type filter by clicking "All"
      const allChip = screen.getByRole("button", { name: "All" });
      fireEvent.click(allChip);

      expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();
      expect(screen.getByText("Microeconomics Tutorial 1")).toBeInTheDocument();
      expect(screen.getByText("2023 EndSem Exam Paper")).toBeInTheDocument();

      // 4. Course dropdown filtering
      const courseSelect = screen.getByLabelText(/filter files by course/i);
      fireEvent.change(courseSelect, { target: { value: "ECO102" } });

      expect(screen.queryByText("Macroeconomics Notes Chapter 4")).not.toBeInTheDocument();
      expect(screen.getByText("Microeconomics Tutorial 1")).toBeInTheDocument();
      expect(screen.queryByText("2023 EndSem Exam Paper")).not.toBeInTheDocument();

      // Reset course dropdown
      fireEvent.change(courseSelect, { target: { value: "" } });
      expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();

      // 5. Search bar filtering
      const searchInput = screen.getByLabelText(/search files in project/i);
      fireEvent.change(searchInput, { target: { value: "EndSem" } });

      expect(screen.queryByText("Macroeconomics Notes Chapter 4")).not.toBeInTheDocument();
      expect(screen.queryByText("Microeconomics Tutorial 1")).not.toBeInTheDocument();
      expect(screen.getByText("2023 EndSem Exam Paper")).toBeInTheDocument();
    });
  });

  describe("Navigation State Resilience (Projects Tab)", () => {
    it("rejects legacy 3-stack history.state and falls back cleanly without crashing", () => {
      // Legacy session before Projects tab had only 3 stacks: Home, Explore, Profile
      const legacyState = {
        currentIndex: 2,
        stacks: [[{ type: "home" }], [{ type: "explore" }], [{ type: "profile" }]],
        rootStack: [],
      };

      // Must be rejected by isNavState so initialNav() falls back to parsePath
      expect(isNavState(legacyState)).toBe(false);
    });

    it("accepts valid 4-stack nav state including Projects tab", () => {
      const validState = {
        currentIndex: 2,
        stacks: [
          [{ type: "home" as const }],
          [{ type: "explore" as const }],
          [{ type: "projects" as const }],
          [{ type: "profile" as const }],
        ],
        rootStack: [],
      };

      expect(isNavState(validState)).toBe(true);
      expect(urlFor(validState)).toBe("/projects");
    });

    it("handles urlFor safely even on corrupted or out-of-bounds nav state without crashing", () => {
      const corruptedState = {
        currentIndex: 99,
        stacks: [],
        rootStack: [],
      };

      // visiblePage must not crash with Cannot read properties of undefined (reading 'length')
      expect(() => urlFor(corruptedState as any)).not.toThrow();
      expect(urlFor(corruptedState as any)).toBe("/");
    });
  });

  it("does not show a back button on the Projects root", () => {
    vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([]);
    renderWithProviders(<ProjectsListPage />);
    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeInTheDocument();
  });

  describe("ProjectsListPage 422 Changeset Error Handling", () => {
    it("displays inline field error under project title when backend returns 422 changeset errors on create", async () => {
      vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-token");
      vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
        id: "u1",
        name: "Test User",
        email: "test@example.com",
        googleId: "test",
        avatar: "",
        isAdmin: false,
      });
      vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([]);
      vi.spyOn(remoteDataSource, "createProject").mockRejectedValue(
        new ServerException("name: can't be blank", 422, { name: ["can't be blank"] }),
      );

      renderWithProviders(<ProjectsListPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /create new project/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /create new project/i }));

      const nameInput = screen.getByLabelText(/project title \*/i);
      fireEvent.change(nameInput, { target: { value: "Invalid Project" } });

      fireEvent.click(screen.getByRole("button", { name: /^create project$/i }));

      await waitFor(() => {
        expect(screen.getByText("can't be blank")).toBeInTheDocument();
      });
      expect(document.querySelector(".sp-field-error")).toBeInTheDocument();
    });

    it("displays inline field error under project title when backend returns 422 changeset errors on edit", async () => {
      vi.spyOn(authDataSource, "checkAuth").mockResolvedValue("mock-token");
      vi.spyOn(authDataSource, "getCurrentUser").mockResolvedValue({
        id: "u1",
        name: "Test User",
        email: "test@example.com",
        googleId: "test",
        avatar: "",
        isAdmin: false,
      });
      vi.spyOn(remoteDataSource, "fetchProjects").mockResolvedValue([dummyProject]);
      vi.spyOn(remoteDataSource, "updateProject").mockRejectedValue(
        new ServerException("name: is too short", 422, { name: ["is too short"] }),
      );

      renderWithProviders(<ProjectsListPage />);

      await waitFor(() => {
        expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
      });

      const dotsBtn = screen.getByRole("button", { name: /project actions/i });
      fireEvent.click(dotsBtn);

      const editBtn = screen.getByText("Edit details");
      fireEvent.click(editBtn);

      const editInput = screen.getByLabelText(/project title \*/i);
      fireEvent.change(editInput, { target: { value: "A" } });

      fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

      await waitFor(() => {
        expect(screen.getByText("is too short")).toBeInTheDocument();
      });
      expect(document.querySelector(".sp-field-error")).toBeInTheDocument();
    });
  });

  describe("ProjectDetailPage 422 Changeset Error Handling", () => {
    it("displays inline field error under project title when editing project details returns 422 changeset errors", async () => {
      vi.spyOn(remoteDataSource, "fetchProject").mockResolvedValue(dummyProject);
      vi.spyOn(remoteDataSource, "updateProject").mockRejectedValue(
        new ServerException("name: can't be blank", 422, { name: ["can't be blank"] }),
      );

      renderWithProviders(<ProjectDetailPage projectId="proj-1" />);

      await waitFor(() => {
        expect(screen.getByText("Mid terms eco")).toBeInTheDocument();
      });

      const editButton = screen.getByRole("button", { name: /edit project details/i });
      fireEvent.click(editButton);

      const editInput = screen.getByLabelText(/project title \*/i);
      fireEvent.change(editInput, { target: { value: "Invalid Project" } });

      fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

      await waitFor(() => {
        expect(screen.getByText("can't be blank")).toBeInTheDocument();
      });
      expect(document.querySelector(".sp-field-error")).toBeInTheDocument();
    });
  });

  describe("SharedProjectPage (Public Read-Only)", () => {
    it("renders shared project without requiring authentication and displays files", async () => {
      const publicProject: SPProject = {
        id: "proj-shared-1",
        name: "Public Mathematics Collection",
        description: "Shared lecture notes and problem sets",
        isPublic: true,
        files: [
          {
            ...dummyFile,
            likedByMe: false,
          },
        ],
      };

      const fetchSharedSpy = vi.spyOn(remoteDataSource, "fetchSharedProject").mockResolvedValue(publicProject);

      renderWithProviders(<SharedProjectPage token="token-pub-456" />);

      await waitFor(() => {
        expect(screen.getByText("Public Mathematics Collection")).toBeInTheDocument();
        expect(screen.getByText("Shared lecture notes and problem sets")).toBeInTheDocument();
        expect(screen.getByText("Shared Project (Read-Only)")).toBeInTheDocument();
        expect(screen.getByText("Macroeconomics Notes Chapter 4")).toBeInTheDocument();
      });

      expect(fetchSharedSpy).toHaveBeenCalledWith("token-pub-456");
      // Read-only page should not show edit or share action buttons
      expect(screen.queryByRole("button", { name: /edit project details/i })).not.toBeInTheDocument();
    });
  });

  describe("DeleteProjectModal", () => {
    const testProject: SPProject = {
      id: "proj-to-delete",
      name: "Midterm Prep 2024",
      description: "Notes for midterms",
      isPublic: false,
    };

    it("renders with theme dialog structure and simple confirmation message", () => {
      render(
        <DeleteProjectModal
          project={testProject}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />,
      );

      // Verify theme classes
      expect(document.querySelector(".sp-modal-scrim")).toBeInTheDocument();
      expect(document.querySelector(".sp-dialog-box.sp-delete-project-dialog")).toBeInTheDocument();
      expect(document.querySelector(".sp-dialog-header h3")?.textContent).toBe("Delete Project");

      // Verify simple prompt
      expect(screen.getByText(/Are you sure you want to delete/i)).toBeInTheDocument();
      expect(screen.getByText("Midterm Prep 2024")).toBeInTheDocument();
      // Ensure verbose explanation is not present
      expect(screen.queryByText(/This will remove the project collection/i)).not.toBeInTheDocument();
    });

    it("has a close cross button with aria-label that invokes onClose", () => {
      const onCloseSpy = vi.fn();
      render(
        <DeleteProjectModal
          project={testProject}
          onClose={onCloseSpy}
          onConfirm={vi.fn()}
        />,
      );

      const closeCrossBtn = screen.getByRole("button", { name: /close dialog/i });
      expect(closeCrossBtn).toBeInTheDocument();
      fireEvent.click(closeCrossBtn);
      expect(onCloseSpy).toHaveBeenCalledTimes(1);
    });

    it("closes when Cancel button is clicked or Escape key is pressed", () => {
      const onCloseSpy = vi.fn();
      render(
        <DeleteProjectModal
          project={testProject}
          onClose={onCloseSpy}
          onConfirm={vi.fn()}
        />,
      );

      const cancelBtn = screen.getByRole("button", { name: "Cancel" });
      fireEvent.click(cancelBtn);
      expect(onCloseSpy).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(window, { key: "Escape" });
      expect(onCloseSpy).toHaveBeenCalledTimes(2);
    });

    it("invokes onConfirm when Delete button is clicked and shows loading state", () => {
      const onConfirmSpy = vi.fn();
      const { rerender } = render(
        <DeleteProjectModal
          project={testProject}
          onClose={vi.fn()}
          onConfirm={onConfirmSpy}
          deleting={false}
        />,
      );

      const deleteBtn = screen.getByRole("button", { name: "Delete" });
      fireEvent.click(deleteBtn);
      expect(onConfirmSpy).toHaveBeenCalledTimes(1);

      rerender(
        <DeleteProjectModal
          project={testProject}
          onClose={vi.fn()}
          onConfirm={onConfirmSpy}
          deleting={true}
        />,
      );

      expect(screen.getByRole("button", { name: "Deleting..." })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(screen.getByRole("button", { name: /close dialog/i })).toBeDisabled();
    });
  });
});

