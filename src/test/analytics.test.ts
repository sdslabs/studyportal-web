import { beforeEach, describe, expect, it, vi } from "vitest";
const config = { url: "http://localhost:3002", websiteId: "00000000-0000-4000-8000-000000000001" };

beforeEach(() => {
  vi.resetModules();
  document.head.querySelectorAll('script').forEach(el => el.remove());
  delete window.umami;
  window.history.replaceState({}, "", "/");
  Object.defineProperty(navigator, "doNotTrack", { configurable: true, value: undefined });
});

describe("optional Umami analytics", () => {
  it("does not load without configuration or with invalid/insecure configuration", async () => {
    const { initializeAnalytics } = await import("../services/analytics");
    initializeAnalytics({ url: undefined, websiteId: undefined });
    initializeAnalytics({ ...config, websiteId: "invalid" });
    initializeAnalytics({ ...config, url: "http://analytics.example.com" });
    expect(document.querySelector('script')).toBeNull();
  });

  it("honors do-not-track", async () => {
    Object.defineProperty(navigator, "doNotTrack", { configurable: true, value: "1" });
    (await import("../services/analytics")).initializeAnalytics(config);
    expect(document.querySelector('script')).toBeNull();
  });

  it("queues initial pageview once and tracks SPA back/forward routes without private URLs", async () => {
    const { initializeAnalytics, trackPageView } = await import("../services/analytics");
    initializeAnalytics(config);
    initializeAnalytics(config);
    trackPageView("/?oauth=private");
    const track = vi.fn(); window.umami = { track };
    const script = document.querySelector('script')!;
    expect(script.dataset.autoTrack).toBe("false");
    script.dispatchEvent(new Event("load"));
    expect(track).toHaveBeenCalledTimes(1);
    trackPageView("/projects/private-project?name=Secret");
    trackPageView("/s/secret-token");
    trackPageView("/files/MA-201?search=private");
    trackPageView("/");
    expect(track.mock.calls.map(([p]) => p.url)).toEqual(["/", "/projects/:id", "/s/:token", "/files/MA-201", "/"]);
    expect(JSON.stringify(track.mock.calls)).not.toMatch(/Secret|secret-token|private-project|private/);
  });

  it("copies only approved event metadata and never includes title/referrer or query secrets", async () => {
    const { initializeAnalytics, trackEvent } = await import("../services/analytics");
    window.history.replaceState({}, "", "/activity?token=secret");
    document.title = "Student Private Name";
    initializeAnalytics(config);
    const track = vi.fn(); window.umami = { track };
    document.querySelector('script')!.dispatchEvent(new Event("load"));
    trackEvent("document_viewed", { file_id: "file-1", course_code: "MA-201", email: "secret@iitr.ac.in", signed_url: "secret" } as never);
    const event = track.mock.calls[track.mock.calls.length - 1][0];
    expect(event.data).toEqual({ file_id: "file-1", course_code: "MA-201" });
    expect(event.title).toBe("StudyPortal");
    expect(event.referrer).toBe("");
    expect(event.url).toBe("/activity");
    expect(JSON.stringify(track.mock.calls)).not.toMatch(/secret|Student Private/);
  });

  it("analytics errors never break app actions", async () => {
    const { initializeAnalytics, trackEvent } = await import("../services/analytics");
    initializeAnalytics(config);
    window.umami = { track: () => { throw new Error("blocked"); } };
    expect(() => document.querySelector('script')!.dispatchEvent(new Event("load"))).not.toThrow();
    expect(() => trackEvent("download_clicked")).not.toThrow();
    window.umami.track = () => Promise.reject(new Error("offline"));
    trackEvent("upload_completed");
    await Promise.resolve();
  });
});
