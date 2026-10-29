import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { SPSideNav } from "../components/nav/navbars";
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

  it("keeps global search in the header and moves the avatar out of it", () => {
    render(<TopBar />);

    expect(screen.getByTestId("global-search")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /account menu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^upload$/i })).not.toBeInTheDocument();
  });

  it("opens the account menu upon clicking the avatar, with only Name, Email, and Log out (no Profile or Activity)", () => {
    render(<SPSideNav currentIndex={0} onTap={vi.fn()} breakpoint="expanded" />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    expect(avatarBtn).toBeInTheDocument();

    // Menu initially closed
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Click avatar button to open
    fireEvent.click(avatarBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    // Shows user details
    const menu = within(screen.getByRole("menu", { name: "Account" }));
    expect(menu.getByText("Anee Jain")).toBeInTheDocument();
    expect(menu.getByText("anee@iitr.ac.in")).toBeInTheDocument();

    // Contains Log out
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();

    // Does NOT contain Profile or Activity
    expect(screen.queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();
    expect(menu.queryByRole("button", { name: "Activity" })).not.toBeInTheDocument();

    // Does NOT contain duplicate Upload files or Request files
    expect(screen.queryByRole("button", { name: "Upload files" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request files" })).not.toBeInTheDocument();
  });

  it("triggers logout dialog when clicking Log out", () => {
    render(<SPSideNav currentIndex={0} onTap={vi.fn()} breakpoint="expanded" />);

    const avatarBtn = screen.getByRole("button", { name: /account menu/i });
    fireEvent.click(avatarBtn);

    const logoutItem = screen.getByRole("button", { name: "Log out" });
    fireEvent.click(logoutItem);

    expect(mockShowLogoutDialog).toHaveBeenCalledWith(mockLogout);
  });
});


describe("Sidebar collapse controls", () => {
  it("collapses and expands without navigating, keeping account access available", () => {
    const navigate = vi.fn();
    render(<SPSideNav currentIndex={0} onTap={navigate} breakpoint="expanded" />);
    expect(screen.getByRole("navigation", { name: "Primary" })).toHaveClass("expanded");
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByRole("navigation", { name: "Primary" })).not.toHaveClass("expanded");
    expect(screen.getByRole("button", { name: "Account menu" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(screen.getByRole("navigation", { name: "Primary" })).toHaveClass("expanded");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("allows account actions from the collapsed sidebar and closes on Escape", () => {
    render(<SPSideNav currentIndex={1} onTap={vi.fn()} breakpoint="medium" />);
    const avatar = screen.getByRole("button", { name: "Account menu" });
    fireEvent.click(avatar);
    expect(screen.getByRole("menu", { name: "Account" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(avatar).toHaveFocus();
  });
});
