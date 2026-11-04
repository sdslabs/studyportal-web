import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SPBottomNavBar, SPSideNav } from "../components/nav/navbars";

const mockPush = vi.fn();

vi.mock("../navigation/StudyPortalMain", () => ({
  useOptionalDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: vi.fn(),
  }),
  useDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: vi.fn(),
  }),
}));

vi.mock("../store/store", () => ({
  useStore: () => ({
    user: {
      status: "loaded",
      data: {
        id: "user-1",
        name: "Anee Jain 24323005",
        email: "anee_j@ma.iitr.ac.in",
        avatar: "",
      },
    },
    pins: { status: "loaded", data: [] },
    recentFiles: { status: "loaded", data: [] },
    bookmarks: { status: "loaded", data: [] },
    getCurrentUser: vi.fn(),
    togglePinCourse: vi.fn(),
    toggleBookmark: vi.fn(),
    setRecent: vi.fn(),
    removeRecent: vi.fn(),
    downloadWithProgress: vi.fn(),
  }),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    state: { kind: "loggedIn", token: "mock-token" },
    checkAuth: vi.fn(),
    signInWithGoogle: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe("Mobile Phone Navigation (mimicking Flutter SPBottomNavBar)", () => {
  it("renders all 3 primary destinations matching Flutter app: Home, Explore, Profile", () => {
    const onTap = vi.fn();
    render(<SPBottomNavBar currentIndex={0} onTap={onTap} />);

    // Check that Home, Explore, Profile are present
    expect(screen.getByRole("button", { name: /home/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /explore/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /profile/i })).toBeInTheDocument();
  });

  it("marks the active tab with aria-current='page' and selected CSS class", () => {
    const onTap = vi.fn();
    const { rerender } = render(<SPBottomNavBar currentIndex={0} onTap={onTap} />);

    const homeBtn = screen.getByRole("button", { name: /home/i });
    expect(homeBtn).toHaveAttribute("aria-current", "page");
    expect(homeBtn.className).toContain("selected");

    const exploreBtn = screen.getByRole("button", { name: /explore/i });
    expect(exploreBtn).not.toHaveAttribute("aria-current");
    expect(exploreBtn.className).not.toContain("selected");

    // Switch active tab to Projects (index 2)
    rerender(<SPBottomNavBar currentIndex={2} onTap={onTap} />);
    const projectsBtn = screen.getByRole("button", { name: /projects/i });
    expect(projectsBtn).toHaveAttribute("aria-current", "page");
    expect(projectsBtn.className).toContain("selected");

    // Switch active tab to Profile (index 3)
    rerender(<SPBottomNavBar currentIndex={3} onTap={onTap} />);
    const profileBtn = screen.getByRole("button", { name: /profile/i });
    expect(profileBtn).toHaveAttribute("aria-current", "page");
    expect(profileBtn.className).toContain("selected");
  });

  it("calls onTap with the exact tab index when tapped on mobile", () => {
    const onTap = vi.fn();
    render(<SPBottomNavBar currentIndex={0} onTap={onTap} />);

    fireEvent.click(screen.getByRole("button", { name: /explore/i }));
    expect(onTap).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: /projects/i }));
    expect(onTap).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: /profile/i }));
    expect(onTap).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: /home/i }));
    expect(onTap).toHaveBeenCalledWith(0);
  });
});

describe("Desktop SPSideNav (unified navigation and contribution rail)", () => {
  it("renders primary destinations and houses Contribute actions: Upload, Request, Activity", () => {
    mockPush.mockClear();
    const onTap = vi.fn();
    render(<SPSideNav currentIndex={0} onTap={onTap} breakpoint="expanded" />);

    // Primary destinations exist on web (Profile removed for web view)
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Explore")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();

    // Contribute actions exist in sidebar
    expect(screen.getByText("Contribute")).toBeInTheDocument();
    const uploadTile = screen.getByText("Upload");
    const requestTile = screen.getByText("Request");
    const activityTile = screen.getByText("Activity");

    expect(uploadTile).toBeInTheDocument();
    expect(requestTile).toBeInTheDocument();
    expect(activityTile).toBeInTheDocument();

    // Clicking Upload triggers navigation to upload page
    fireEvent.click(uploadTile);
    expect(mockPush).toHaveBeenCalledWith({ type: "upload" });

    // Clicking Request triggers navigation to request page
    fireEvent.click(requestTile);
    expect(mockPush).toHaveBeenCalledWith({ type: "request" });
  });

  it("provides accessible aria-labels for all destination and contribute tiles when collapsed", () => {
    const onTap = vi.fn();
    render(<SPSideNav currentIndex={1} onTap={onTap} breakpoint="medium" />);

    // In collapsed rail, labels are visually hidden but aria-labels remain for screen readers
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Explore" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Projects" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Activity" })).toBeInTheDocument();
  });
});

describe("BranchCard 4-Color Checkerboard & CourseCard Branch Uniform Colors", () => {
  it("cycles branch card colors in Flutter's exact 4-color checkerboard order", async () => {
    const { BranchCard, SP_CARD_COLORS } = await import("../components/Cards");
    const testBranch = { id: "b1", name: "Architecture", department: "Dept of Arch" };

    const { container: c0 } = render(<BranchCard branch={testBranch} colorIndex={0} />);
    const { container: c1 } = render(<BranchCard branch={testBranch} colorIndex={1} />);
    const { container: c2 } = render(<BranchCard branch={testBranch} colorIndex={2} />);
    const { container: c3 } = render(<BranchCard branch={testBranch} colorIndex={3} />);

    expect(c0.querySelector(".sp-course-card")).toHaveStyle({ background: `var(--sp-card-blue, ${SP_CARD_COLORS[0].toLowerCase()})` }); // #3270E4 Light Blue
    expect(c1.querySelector(".sp-course-card")).toHaveStyle({ background: `var(--sp-card-red, ${SP_CARD_COLORS[1].toLowerCase()})` }); // #CF4141 Red
    expect(c2.querySelector(".sp-course-card")).toHaveStyle({ background: `var(--sp-card-slate, ${SP_CARD_COLORS[2].toLowerCase()})` }); // #20284C Royal Navy
    expect(c3.querySelector(".sp-course-card")).toHaveStyle({ background: `var(--sp-card-green, ${SP_CARD_COLORS[3].toLowerCase()})` }); // #0D891B Green
  });

  it("applies uniform branch color to CourseCard when branchColor is provided", async () => {
    const { CourseCard } = await import("../components/Cards");
    const testCourse = { id: "c1", courseCode: "MAL-417", courseName: "Mathematical Image Processing", semester: 1 };

    // When inside Mathematics and Computing, branchColor is green (#0D891B)
    const { container } = render(
      <CourseCard course={testCourse} pinned={false} branchColor="#0D891B" />
    );

    expect(container.querySelector(".sp-course-card")).toHaveStyle({ background: "var(--sp-card-green, #0d891b)" });
    expect(screen.getByText("MAL-417")).toBeInTheDocument();
    expect(screen.getByText("Mathematical Image Processing")).toBeInTheDocument();
  });
});

describe("HomeSections Flutter Replication", () => {
  it("keeps See all in the Pinned header without an empty dashboard message", async () => {
    const { PinnedSection } = await import("../components/HomeSections");
    const onSeeAll = vi.fn();

    render(<PinnedSection onTap={onSeeAll} />);

    // Header has Pinned
    expect(screen.getByText("Pinned")).toBeInTheDocument();
    // Home never shows an empty pins message
    expect(screen.queryByText("No Pinned Courses")).not.toBeInTheDocument();
    // See all stays in the section header
    const seeAllBtn = screen.getByRole("button", { name: /see all/i });
    expect(seeAllBtn).toBeInTheDocument();
    fireEvent.click(seeAllBtn);
    expect(onSeeAll).toHaveBeenCalled();
  });

  it("renders Recent and Bookmarked sections with 'No Recent Files' and 'No Bookmarks Yet'", async () => {
    const { RecentSection, BookmarkedSection } = await import("../components/HomeSections");
    const onSeeAllRecent = vi.fn();
    const onSeeAllBookmarked = vi.fn();

    const emptyState = { status: "loaded" as const, data: [] };

    render(
      <>
        <RecentSection state={emptyState} bookmarks={emptyState} onSeeAll={onSeeAllRecent} />
        <BookmarkedSection state={emptyState} onSeeAll={onSeeAllBookmarked} />
      </>
    );

    expect(screen.getByText("No Recent Files")).toBeInTheDocument();
    expect(screen.getByText("No Bookmarks Yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /see all/i })).toHaveLength(2);
  });
});

describe("Profile Page Mobile Banner & Flutter Components", () => {
  it("renders the peach background banner with navy circle avatar, title-case name, and SDSLabs footer", async () => {
    const { ProfilePage } = await import("../pages/ProfilePages");
    const { container } = render(<ProfilePage />);

    // Peach banner element exists
    expect(container.querySelector(".sp-profile-banner")).toBeInTheDocument();
    expect(container.querySelector(".sp-profile-bg-svg")).toHaveAttribute("src", "/svgs/profile_background.svg");

    // Navy circle avatar with white initial A
    const avatar = container.querySelector(".sp-profile-circle-avatar");
    expect(avatar).toBeInTheDocument();
    expect(avatar?.textContent).toBe("A");

    // Display names use title case; email is unchanged
    expect(screen.getAllByText("Anee Jain 24323005")[0]).toBeInTheDocument();
    expect(screen.getAllByText("anee_j@ma.iitr.ac.in")[0]).toBeInTheDocument();

    // 4 action buttons
    expect(screen.getByText("Upload Files")).toBeInTheDocument();
    expect(screen.getByText("Request Files")).toBeInTheDocument();
    expect(screen.getByText("Activity")).toBeInTheDocument();
    expect(screen.getByText("Logout")).toBeInTheDocument();

    // SDSLabs footer branding
    const credit = container.querySelector(".sp-profile-sdslabs-footer");
    expect(credit).toHaveTextContent("Made with ❤️ by SDSLabs");
  });
});

describe("Design Refinements Across All Screen Widths", () => {
  it("renders course pin button without translucent background", async () => {
    const { CourseCard } = await import("../components/Cards");
    const testCourse = { id: "c1", courseCode: "MAL-417", courseName: "Mathematical Image Processing", semester: 1 };

    const { container } = render(
      <CourseCard course={testCourse} pinned={false} />
    );

    const pinBtn = container.querySelector(".sp-card-pin");
    expect(pinBtn).toBeInTheDocument();
    // Verify it does not have the old translucent white color inline or in class
    expect(pinBtn?.className).toBe("sp-card-pin");
  });

  it("removes navigation links from SPFooter, keeping only branding and credits", async () => {
    const { SPFooter } = await import("../components/nav/SPFooter");
    const { container } = render(<SPFooter />);

    // Branding exists
    expect(screen.getByText("StudyPortal")).toBeInTheDocument();
    expect(container.querySelector(".sp-footer-meta")).toBeInTheDocument();

    // Redundant bottom navigation links are removed
    expect(screen.queryByRole("navigation", { name: "Footer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request files" })).not.toBeInTheDocument();
  });

  it("renders BranchCard with native title tooltip supporting trailing ellipsis", async () => {
    const { BranchCard } = await import("../components/Cards");
    const longBranch = {
      id: "b-long",
      name: "Electronics and Communication Engineering",
      department: "Dept of ECE",
    };

    const { container } = render(<BranchCard branch={longBranch} />);
    const codeEl = container.querySelector(".code");
    expect(codeEl).toBeInTheDocument();
    expect(codeEl).toHaveAttribute("title", "Electronics and Communication Engineering");
    expect(codeEl?.textContent).toBe("Electronics and Communication Engineering");
  });

  it("houses TopBar brand inside sp-topbar-brand-area so search bar aligns after side panel", async () => {
    const { TopBar } = await import("../components/nav/TopBar");
    const { container } = render(<TopBar />);

    const brandArea = container.querySelector(".sp-topbar-brand-area");
    expect(brandArea).toBeInTheDocument();
    expect(brandArea?.querySelector(".sp-brand")).toBeInTheDocument();
  });

  it("wraps files inside sp-file-scroll-section card matching Flutter FileScrollSection", async () => {
    const { FileScrollSection } = await import("../components/FileTabs");
    const { container } = render(
      <FileScrollSection files={[<div key="1">File 1</div>]} />,
    );

    const card = container.querySelector(".sp-file-scroll-section");
    expect(card).toBeInTheDocument();
    expect(card?.querySelector(".sp-file-grid")).toBeInTheDocument();
  });

  it("renders profile action buttons in clean card with no sticky hover classes", async () => {
    const { ProfilePage } = await import("../pages/ProfilePages");
    const { container } = render(<ProfilePage />);

    const actionsCard = container.querySelector(".sp-action-buttons");
    expect(actionsCard).toBeInTheDocument();
    const buttons = actionsCard?.querySelectorAll(".sp-profile-button");
    expect(buttons?.length).toBe(4);
    // Verify none of the buttons have a selected or hovered class forced upon mounting
    buttons?.forEach((btn) => {
      expect(btn).not.toHaveClass("hovered");
      expect(btn).not.toHaveClass("selected");
    });
  });

  it("renders FileTile with single-line file-name without course code on Home sections", async () => {
    const { FileTile } = await import("../components/FileTile");
    const testFile = {
      id: "f-test",
      name: "Adsignmemt 2 Ansh 25115016 EE 1.pdf",
      type: "tutorial" as const,
      courseCode: "MAB-103",
      courseName: "Mathematics",
      views: 0,
      downloads: 0,
      uploadedAt: "2026-09-28",
      s3Url: "",
      status: "approved" as const,
      description: "",
      requestId: null,
    };

    const { container } = render(
      <FileTile file={testFile} isBookmarked={false} />,
    );

    const tile = container.querySelector(".sp-file-tile");
    expect(tile).toBeInTheDocument();

    const meta = container.querySelector(".file-meta");
    expect(meta).toBeInTheDocument();

    const name = container.querySelector(".file-name");
    expect(name).toBeInTheDocument();
    expect(name?.textContent).toBe("Adsignmemt 2 Ansh 25115016 EE 1.pdf");
    expect(name).toHaveAttribute("title", "Adsignmemt 2 Ansh 25115016 EE 1.pdf");

    // On Home (showCourse=false by default), no course code subtitle is rendered
    expect(container.querySelector(".file-course")).toBeNull();

    // Sp-popup-anchor with 3 dots button is present
    expect(container.querySelector(".sp-popup-anchor")).toBeInTheDocument();
  });

  it("renders RecentSection with sp-file-section-body container and course code in Projects format", async () => {
    const { RecentSection } = await import("../components/HomeSections");
    const testFiles = [
      {
        id: "f-1",
        name: "Adsignmemt 2 Ansh 25115016 EE 1.pdf",
        type: "tutorial" as const,
        courseCode: "MAB-103",
        courseName: "Mathematics",
        views: 0,
        downloads: 0,
        uploadedAt: "2026-09-28",
        s3Url: "",
        status: "approved" as const,
        description: "",
        requestId: null,
      },
    ];

    const { container } = render(
      <RecentSection
        state={{ status: "loaded", data: testFiles }}
        bookmarks={{ status: "loaded", data: [] }}
        onSeeAll={vi.fn()}
      />,
    );

    // Section body wrapper exists for matching Flutter height
    const body = container.querySelector(".sp-file-section-body");
    expect(body).toBeInTheDocument();

    // Contains the file tile with course code subtitle matching Projects format
    expect(container.querySelector(".file-name")).toBeInTheDocument();
    expect(container.querySelector(".file-course")).toBeInTheDocument();
    expect(container.querySelector(".file-course")?.textContent).toBe("MAB-103");

    // See all action is rendered
    expect(screen.getByRole("button", { name: /see all/i })).toBeInTheDocument();
  });

  it("renders FileTabs with single-row scrollable tabs track matching Flutter TabBar", async () => {
    const { FileTabs } = await import("../components/FileTabs");
    const testFile = {
      id: "f-1",
      name: "Adsignmemt 2 Ansh 25115016 EE 1.pdf",
      type: "tutorial" as const,
      courseCode: "MAB-103",
      courseName: "Mathematics",
      views: 0,
      downloads: 0,
      uploadedAt: "2026-09-28",
      s3Url: "",
      status: "approved" as const,
      description: "",
      requestId: null,
    };

    const { container } = render(
      <FileTabs
        screen="MAB-103"
        allFiles={[testFile]}
        buildTile={(file) => <div key={file.id}>{file.name}</div>}
      />,
    );

    const tabsBar = container.querySelector(".sp-filter-tabs-bar");
    expect(tabsBar).toBeInTheDocument();

    const scrollTrack = tabsBar?.querySelector(".sp-filter-tabs-scroll");
    expect(scrollTrack).toBeInTheDocument();
    expect(scrollTrack?.querySelectorAll(".sp-chip").length).toBe(6);

    // File count badge is removed
    const countBadge = tabsBar?.querySelector(".sp-files-count-badge");
    expect(countBadge).not.toBeInTheDocument();

    // Year filter dropdown is present in the tabs bar
    const yearSelect = tabsBar?.querySelector("#sp-file-year-select");
    expect(yearSelect).toBeInTheDocument();
    expect(yearSelect?.textContent).toContain("All Years");

    const card = container.querySelector(".sp-file-scroll-section");
    expect(card).toBeInTheDocument();
  });

  it("renders ProjectCard and NewProjectCard sharing square card structure with CourseCard", async () => {
    const { ProjectCard, NewProjectCard } = await import("../components/ProjectCard");
    const testProject = {
      id: "p-1",
      name: "mid term math",
      description: "mte prep",
      isPublic: false,
      filesCount: 3,
      createdAt: "2026-10-20",
      updatedAt: "2026-10-25",
    };

    const { container: projContainer } = render(
      <ProjectCard project={testProject} onClick={() => {}} />,
    );
    const card = projContainer.querySelector(".sp-project-card");
    expect(card).toBeInTheDocument();
    expect(card).toHaveClass("sp-course-card");
    expect(card?.querySelector(".sp-course-card-pattern")).toBeInTheDocument();
    expect(card?.querySelector(".titles")).toBeInTheDocument();
    expect(card?.querySelector(".code-text")?.textContent).toBe("mid term math");

    const { container: newProjContainer } = render(
      <NewProjectCard onClick={() => {}} />,
    );
    const newCard = newProjContainer.querySelector(".sp-new-project-card");
    expect(newCard).toBeInTheDocument();
    expect(newCard?.querySelector(".sp-new-project-title")?.textContent).toBe("Create New Project");
  });

  it("calculates columns dynamically according to width and renders beyond 4 pins on wide containers", async () => {
    const { useResponsiveColumns } = await import("../components/HomeSections");
    const { renderHook, act } = await import("@testing-library/react");

    // Test hook default count
    const { result } = renderHook(() => useResponsiveColumns(160, 16, 4));
    expect(result.current.cols).toBe(4);

    // Mock an element with width 1100px (1060px inner width with 20px padding)
    const mockEl = document.createElement("div");
    Object.defineProperty(mockEl, "clientWidth", { value: 1100, configurable: true });
    Object.defineProperty(result.current.containerRef, "current", { value: mockEl, configurable: true });

    // Trigger window resize event to run update
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    // innerW = 1100 - 0 = 1100 (in jsdom computed padding default 0)
    // Math.floor((1100 + 16) / 176) = Math.floor(1116 / 176) = 6
    expect(result.current.cols).toBe(6);

    // Test mobile width < 720px sets 2 columns (single row)
    Object.defineProperty(mockEl, "clientWidth", { value: 500, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current.cols).toBe(2);
  });
});


