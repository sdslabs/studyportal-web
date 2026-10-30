import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GlobalSearch } from "../components/nav/GlobalSearch";
import { SPSideNav } from "../components/nav/navbars";
import { remoteDataSource } from "../api/remoteDataSource";
const { getPins } = vi.hoisted(() => ({getPins: vi.fn()}));
vi.mock("../store/store", () => ({useStore: () => ({getPins, user: {status: "loaded", data: {name: "Test", email: "test@example.com", avatar: ""}}, pins: {status: "loaded", data: []}, recentFiles: {status: "loaded", data: []}, bookmarks: {status: "loaded", data: []}, downloads: {status: "loaded", data: []}})}));
vi.mock("../navigation/StudyPortalMain", () => ({useDestinationNav: () => ({push: vi.fn(), switchTab: vi.fn()})}));
vi.mock("../auth/AuthContext", () => ({useAuth: () => ({logout: vi.fn()})}));
vi.mock("../components/uiHost", () => ({useUIHost: () => ({showLogoutDialog: vi.fn()})}));
vi.mock("../services/snackbar", () => ({useSPSnackbar: () => vi.fn()}));
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  vi.spyOn(remoteDataSource, "fetchBranches").mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());
describe("App keyboard shortcuts", () => {
  it.each(["ctrlKey", "metaKey"])("focuses and selects search using %s + K", modifier => {
    render(<GlobalSearch />);
    const input = screen.getByRole("textbox", {name: "Search StudyPortal"}) as HTMLInputElement;
    fireEvent.change(input, {target: {value: "MAC-102"}}); input.blur();
    fireEvent.keyDown(window, {key: "k", [modifier]: true});
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0); expect(input.selectionEnd).toBe(7);
  });
  it("toggles the sidebar with Ctrl+B and Cmd+B", () => {
    render(<SPSideNav currentIndex={0} onTap={vi.fn()} breakpoint="expanded" />);
    fireEvent.keyDown(window, {key: "b", ctrlKey: true});
    expect(screen.getByRole("button", {name: "Expand sidebar"})).toHaveAttribute("aria-expanded", "false");
    fireEvent.keyDown(window, {key: "b", metaKey: true});
    expect(screen.getByRole("button", {name: "Collapse sidebar"})).toHaveAttribute("aria-expanded", "true");
  });
  it("preserves editing shortcuts and ignores repeated keys", () => {
    render(<><textarea aria-label="Description" /><SPSideNav currentIndex={0} onTap={vi.fn()} breakpoint="expanded" /></>);
    fireEvent.keyDown(screen.getByRole("textbox"), {key: "b", ctrlKey: true});
    fireEvent.keyDown(window, {key: "b", ctrlKey: true, repeat: true});
    expect(screen.getByRole("button", {name: "Collapse sidebar"})).toHaveAttribute("aria-expanded", "true");
  });
  it("does not focus hidden search or change the sidebar behind a dialog", () => {
    render(<><div aria-hidden="true"><GlobalSearch /></div><SPSideNav currentIndex={0} onTap={vi.fn()} breakpoint="medium" /><div role="dialog" aria-label="Edit project" /></>);
    fireEvent.keyDown(window, {key: "k", ctrlKey: true});
    expect(document.querySelector('input[aria-label="Search StudyPortal"]')).not.toHaveFocus();
    fireEvent.keyDown(window, {key: "b", ctrlKey: true});
    expect(screen.getByRole("button", {name: "Expand sidebar"})).toHaveAttribute("aria-expanded", "false");
  });
  it("does not leave shortcut listeners behind after unmounting", () => {
    const view = render(<GlobalSearch />); view.unmount();
    const event = new KeyboardEvent("keydown", {key: "k", ctrlKey: true, cancelable: true});
    window.dispatchEvent(event); expect(event.defaultPrevented).toBe(false);
  });
});
