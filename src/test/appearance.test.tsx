import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppearanceSync, setAppearance } from "../theme/appearance";
import { AppearanceControl } from "../components/AppearanceControl";

let systemDark = false;
let listeners: Set<() => void>;
beforeEach(() => {
  listeners = new Set(); systemDark = false;
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    get matches() { return systemDark; },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  })));
  localStorage.clear(); setAppearance("system");
});
afterEach(() => vi.restoreAllMocks());
function mount() { return render(<><AppearanceSync /><AppearanceControl /></>); }
function changeSystem(dark: boolean) {act(() => {systemDark = dark; listeners.forEach(fn => fn());});}

describe("Appearance", () => {
  it("defaults to system preference without a saved choice", () => {
    mount();
    act(() => {localStorage.clear(); window.dispatchEvent(new StorageEvent("storage", {key: null}));});
    changeSystem(false);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("switch")).not.toBeChecked();
    changeSystem(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("switch")).toBeChecked();
  });
  it("follows system changes and keeps an explicit choice until the system default is restored", () => {
    mount(); expect(document.documentElement.dataset.theme).toBe("light");
    changeSystem(true); expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("switch")).toBeChecked();
    fireEvent.click(screen.getByRole("switch", {name: "Dark mode"}));
    changeSystem(false); changeSystem(true);
    expect(document.documentElement.dataset.theme).toBe("light");
    act(() => setAppearance("system"));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("persists the selected mode and applies it to portalled dialog styles and native controls", () => {
    mount(); fireEvent.click(screen.getByRole("switch", {name: "Dark mode"}));
    expect(localStorage.getItem("studyportal-theme")).toBe("dark");
    expect(document.body).toHaveClass("sp-dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });
  it("syncs another tab's preference and handles cleared storage", () => {
    mount();
    act(() => {localStorage.setItem("studyportal-theme", "dark"); window.dispatchEvent(new StorageEvent("storage", {key: "studyportal-theme"}));});
    expect(screen.getByRole("switch")).toBeChecked();
    act(() => {localStorage.clear(); window.dispatchEvent(new StorageEvent("storage", {key: null}));});
    expect(screen.getByRole("switch")).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
  it("still changes appearance when persistent storage is unavailable", () => {
    mount(); vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {throw new Error("unavailable");});
    fireEvent.click(screen.getByRole("switch", {name: "Dark mode"}));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("removes media listeners on unmount", () => {
    const view = mount(); expect(listeners.size).toBe(1);
    view.unmount(); expect(listeners.size).toBe(0);
  });
});
