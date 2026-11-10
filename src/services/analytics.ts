/** Optional, anonymous Umami integration. No identity or authentication data is sent. */
type Payload = Record<string, unknown>;
type Tracker = { track: (payload: Payload) => Promise<unknown> | void };
declare global { interface Window { umami?: Tracker } }

const events = new Set(["document_viewed", "download_clicked", "upload_completed"]);
const queue: Payload[] = [];
let enabled = false;
let ready = false;
let website = "";
let lastPath = "";

export function analyticsPath(raw: string): string {
  const path = raw.split(/[?#]/)[0];
  if (/^\/files\/[a-zA-Z0-9-]+$/.test(path)) return path;
  if (/^\/projects\//.test(path)) return "/projects/:id";
  if (/^\/s\//.test(path)) return "/s/:token";
  if (/^\/branch\//.test(path)) return "/branch/:id";
  return /^\/(explore|projects|profile|pinned|recent|bookmarked|downloaded|upload|request|activity)?$/.test(path) ? path : "/other";
}

function send(payload: Payload) {
  if (!enabled) return;
  if (!ready || !window.umami) {
    if (queue.length < 30) queue.push(payload);
    return;
  }
  try {
    // A blocked collector must never break a StudyPortal action.
    void Promise.resolve(window.umami.track(payload)).catch(() => {});
  } catch { /* Analytics is best effort. */ }
}

function payload(): Payload {
  return { website, hostname: window.location.hostname, url: analyticsPath(window.location.pathname),
    title: "StudyPortal", referrer: "", language: navigator.language,
    screen: `${window.screen.width}x${window.screen.height}` };
}

export function trackPageView(path = window.location.pathname) {
  const pathname = path.split(/[?#]/)[0];
  if (!enabled || pathname === lastPath) return;
  lastPath = pathname;
  send({ ...payload(), url: analyticsPath(pathname) });
}

export function trackEvent(name: "document_viewed" | "download_clicked" | "upload_completed",
  data: { file_id?: string; course_code?: string; file_type?: string; source?: "viewer" | "save_as" | "file_menu" } = {}) {
  if (!enabled || !events.has(name)) return;
  // Explicitly copy allowed fields so callers cannot accidentally send extra properties.
  const safe = Object.fromEntries(["file_id", "course_code", "file_type", "source"]
    .filter(key => typeof data[key as keyof typeof data] === "string")
    .map(key => [key, String(data[key as keyof typeof data]).slice(0, 100)]));
  send({ ...payload(), name, data: safe });
}

export function initializeAnalytics(config = {
  url: import.meta.env.VITE_UMAMI_URL as string | undefined,
  websiteId: import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined,
}) {
  if (enabled || !config.url || !config.websiteId || navigator.doNotTrack === "1") return;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(config.websiteId)) return;
  let url: URL;
  try { url = new URL(config.url); } catch { return; }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return;
  if (url.username || url.password || url.search || url.hash) return;
  enabled = true;
  website = config.websiteId;
  const script = document.createElement("script");
  script.src = `${url.href.replace(/\/$/, "")}/script.js`;
  script.async = true;
  script.dataset.websiteId = website;
  script.dataset.autoTrack = "false"; // All payloads are explicitly sanitized above.
  script.onload = () => {
    ready = true;
    for (const item of queue.splice(0)) send(item);
  };
  script.onerror = () => { queue.length = 0; enabled = false; };
  document.head.appendChild(script);
  trackPageView();
}
