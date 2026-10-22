import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TopBar } from "../components/nav/TopBar";

const mockPush = vi.fn();
const mockSwitchTab = vi.fn();
const mockShowLogoutDialog = vi.fn();
const mockLogout = vi.fn();

vi.mock("../navigation/StudyPortalMain", () => ({
  useDestinationNav: () => ({
    push: mockPush,
    pop: vi.fn(),
    switchTab: mockSwitchTab,
  }),
}));

vi.mock("../store/store", () => ({
  useStore: () => ({
    user: {
      status: "loaded",
      data: {
        id: "user-123",
        name: "Anee Jain",
        email: "anee@iitr.ac.in",
        avatar: "",
      },
    },
    getCurrentUser: vi.fn(),
  }),
}));

vi.mock("../components/uiHost", () => ({
  useUIHost: () => ({
    showLogoutDialog: mockShowLogoutDialog,
  }),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    logout: mockLogout,
  }),
}));

vi.mock("../components/nav/GlobalSearch", () => ({
  GlobalSearch: () => <div data-testid="global-search">Search</div>,
}));

describe("TopBar & Avatar Dropdown UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the header clean and focused: global search and account avatar, without topbar upload button", () => {
    render(<TopBar />);

    expect(screen.getByTestId("global-search")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /account menu/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^upload$/i })).not.toBeInTheDocument();
  });

  it("opens the account menu upon clicking the avatar, with Profile, Activity, and Log out", () => {
    render(<TopBar />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    expect(avatarBtn).toBeInTheDocument();

    // Menu initially closed
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Click avatar button to open
    fireEvent.click(avatarBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    // Shows user details
    expect(screen.getByText("Anee Jain")).toBeInTheDocument();
    expect(screen.getByText("anee@iitr.ac.in")).toBeInTheDocument();

    // Contains Profile, Activity, and Log out
    expect(screen.getByRole("button", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Activity" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();

    // Does NOT contain duplicate Upload files or Request files
    expect(screen.queryByRole("button", { name: "Upload files" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request files" })).not.toBeInTheDocument();
  });

  it("navigates to Profile when clicking the user header or the Profile item in the menu", () => {
    render(<TopBar />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    fireEvent.click(avatarBtn);

    const profileItem = screen.getByRole("button", { name: "Profile" });
    fireEvent.click(profileItem);

    expect(mockSwitchTab).toHaveBeenCalledWith(2);
  });

  it("navigates to Activity when clicking the Activity item in the menu", () => {
    render(<TopBar />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    fireEvent.click(avatarBtn);

    const activityItem = screen.getByRole("button", { name: "Activity" });
    fireEvent.click(activityItem);

    expect(mockPush).toHaveBeenCalledWith({ type: "activity" });
  });

  it("triggers logout dialog when clicking Log out", () => {
    render(<TopBar />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    fireEvent.click(avatarBtn);

    const logoutItem = screen.getByRole("button", { name: "Log out" });
    fireEvent.click(logoutItem);

    expect(mockShowLogoutDialog).toHaveBeenCalledWith(mockLogout);
  });
});
