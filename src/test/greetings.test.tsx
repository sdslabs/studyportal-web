import { StrictMode, type ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseGreeting, greetingPool, useHomeGreeting } from "../utils/greetings";

beforeEach(() => {localStorage.clear(); vi.spyOn(Math, "random").mockReturnValue(.9);});
afterEach(() => vi.restoreAllMocks());

describe("Home greetings", () => {
  it.each([[5, "Good morning"], [11, "Good morning"], [12, "Good afternoon"], [16, "Good afternoon"], [17, "Good evening"], [21, "Good evening"], [22, "Up late"], [4, "Up late"]])("uses the correct local-time pool at hour %s", (hour, expected) => {
    expect(greetingPool(hour, false, false).some(item => item.startsWith(expected))).toBe(true);
  });
  it("never implies a previous visit or reading history for a new user", () => {
    for (const hour of [6, 14, 19, 23]) {
      const pool = greetingPool(hour, false, false).join(" ");
      expect(pool).not.toMatch(/back|again|left off|what’s next|continue reading|another chapter/i);
      expect(pool).toContain("Welcome, {name}.");
    }
  });
  it("only offers reading-continuation greetings with reading history", () => {
    expect(greetingPool(12, true, false)).not.toContain("Back for another chapter, {name}?");
    expect(greetingPool(12, true, true)).toContain("Back for another chapter, {name}?");
    expect(greetingPool(12, true, false)).toContain("Hello again, {name}.");
  });
  it("excludes the immediately previous greeting from random selection", () => {
    expect(chooseGreeting(["first", "second"], "first", () => 0)).toBe("second");
  });
  it("waits for user/history loading and stays stable during the visit, including Strict Mode", async () => {
    const wrapper = ({children}: {children: ReactNode}) => <StrictMode>{children}</StrictMode>;
    const view = renderHook(({ready, read}) => useHomeGreeting("fresh-visit", "Adesh", ready, read), {initialProps: {ready: false, read: false}, wrapper});
    expect(view.result.current).toBe("Home");
    expect(localStorage.getItem("studyportal:greeting:v1:fresh-visit")).toBeNull();
    view.rerender({ready: true, read: false});
    await waitFor(() => expect(view.result.current).not.toBe("Home"));
    const first = view.result.current;
    expect(first).toContain("Adesh"); expect(first).not.toMatch(/back|again|left off|another chapter/i);
    view.rerender({ready: true, read: true});
    expect(view.result.current).toBe(first);
  });
  it("avoids the saved greeting and keeps visit history separate for each account", async () => {
    localStorage.setItem("studyportal:greeting:v1:returning-user", "What are we studying today, {name}?");
    vi.mocked(Math.random).mockReturnValue(0);
    const view = renderHook(({user}) => useHomeGreeting(user, "Adesh", true, false), {initialProps: {user: "returning-user"}});
    await waitFor(() => expect(view.result.current).not.toBe("Home"));
    expect(view.result.current).not.toBe("What are we studying today, Adesh?");
    view.rerender({user: "new-account"});
    await waitFor(() => expect(view.result.current).toBe("What are we studying today, Adesh?"));
  });
  it("works when local storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {throw new Error("Unavailable");});
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {throw new Error("Unavailable");});
    const view = renderHook(() => useHomeGreeting("private-session", "Adesh", true, false));
    await waitFor(() => expect(view.result.current).toContain("Adesh"));
  });
});
