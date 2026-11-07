import source from "../../public/theme-init.js?raw";
import { describe, expect, it } from "vitest";

function bootstrap(saved: string | null, systemDark: boolean, blocked = false) {
  const root = {dataset: {} as Record<string, string>, style: {} as Record<string, string>};
  const initialize = new Function("document", "localStorage", "window", source);
  initialize({documentElement: root},
    {getItem: () => {if (blocked) throw new Error("Unavailable"); return saved;}},
    {matchMedia: () => ({matches: systemDark})});
  return root;
}
describe("Initial appearance before React mounts", () => {
  it("defaults to system preference (light on a light system), including when storage is blocked", () => {
    expect(bootstrap(null, false).dataset.theme).toBe("light");
    expect(bootstrap(null, false, true).style.colorScheme).toBe("light");
    expect(bootstrap(null, true).dataset.theme).toBe("dark");
    expect(bootstrap(null, true, true).style.colorScheme).toBe("dark");
  });
  it("preserves an explicit saved light or dark choice", () => {
    expect(bootstrap("light", true).dataset.theme).toBe("light");
    expect(bootstrap("dark", false).dataset.theme).toBe("dark");
  });
  it("preserves a legacy explicit system preference", () => {
    expect(bootstrap("system", false).dataset.theme).toBe("light");
    expect(bootstrap("system", true).dataset.theme).toBe("dark");
  });
});
