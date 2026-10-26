/// URL <-> navigation-state mapping for the nested navigator.
///
/// The path names only the *visible* page — the top of the root stack when
/// one is pushed, otherwise the top of the active destination's stack — so
/// every screen gets a shareable address. The exact navigation state (all
/// destination stacks and the root overlay) travels in the history entry's
/// state object: back/forward restore the app precisely even when several
/// states share one address (e.g. upload pushed from home vs explore), while
/// a fresh load of a bare URL derives a sensible state from the path alone.
import type { SPPage } from "./StudyPortalMain";

export interface SPNavState {
  currentIndex: number;
  stacks: SPPage[][];
  rootStack: SPPage[];
}

function visiblePage(state: SPNavState): SPPage {
  if (state.rootStack && state.rootStack.length > 0) {
    return state.rootStack[state.rootStack.length - 1];
  }
  const stack = state.stacks && state.stacks[state.currentIndex];
  if (stack && stack.length > 0) {
    return stack[stack.length - 1];
  }
  return { type: "home" };
}

export function pageToPath(page: SPPage): string {
  switch (page.type) {
    case "home":
      return "/";
    case "explore":
      return "/explore";
    case "projects":
      return "/projects";
    case "projectDetail":
      return `/projects/${encodeURIComponent(page.projectId)}`;
    case "sharedProject":
      return `/s/${encodeURIComponent(page.token)}`;
    case "profile":
      return "/profile";
    case "seeAllPinned":
      return "/pinned";
    case "seeAllRecent":
      return "/recent";
    case "seeAllBookmarked":
      return "/bookmarked";
    case "seeAllDownloaded":
      return "/downloaded";
    case "courseList": {
      const colorParam = page.branchColor ? `&color=${encodeURIComponent(page.branchColor)}` : "";
      return `/branch/${page.branchId}?name=${encodeURIComponent(page.branchName)}${colorParam}`;
    }
    case "filesList":
      return `/files/${encodeURIComponent(page.courseCode)}`;
    case "upload":
      return "/upload";
    case "request":
      return "/request";
    case "activity":
      return "/activity";
  }
}

/** The address of a whole nav state: the path of its visible page. */
export function urlFor(state: SPNavState): string {
  return pageToPath(visiblePage(state));
}

/** Deep links land where the tab bar would have taken you; pages that any
 * destination can push (upload/request/activity) arrive as a root overlay
 * over home, matching their whole-window semantics. */
function stateWith(
  currentIndex: number,
  stack: SPPage[],
  rootStack: SPPage[] = [],
): SPNavState {
  const stacks: SPPage[][] = [
    [{ type: "home" }],
    [{ type: "explore" }],
    [{ type: "projects" }],
    [{ type: "profile" }],
  ];
  stacks[currentIndex] = stack;
  return { currentIndex, stacks, rootStack };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parsePath(url: string): SPNavState {
  const [path, search = ""] = url.split("?");
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : "/";
  const params = new URLSearchParams(search);

  switch (normalized) {
    case "/":
      return stateWith(0, [{ type: "home" }]);
    case "/explore":
      return stateWith(1, [{ type: "explore" }]);
    case "/projects":
      return stateWith(2, [{ type: "projects" }]);
    case "/profile":
      return stateWith(3, [{ type: "profile" }]);
    case "/pinned":
      return stateWith(0, [{ type: "home" }, { type: "seeAllPinned" }]);
    case "/recent":
      return stateWith(0, [{ type: "home" }, { type: "seeAllRecent" }]);
    case "/bookmarked":
      return stateWith(0, [{ type: "home" }, { type: "seeAllBookmarked" }]);
    case "/downloaded":
      return stateWith(0, [{ type: "home" }, { type: "seeAllDownloaded" }]);
    case "/upload":
      return stateWith(0, [{ type: "home" }], [{ type: "upload" }]);
    case "/request":
      return stateWith(0, [{ type: "home" }], [{ type: "request" }]);
    case "/activity":
      return stateWith(0, [{ type: "home" }], [{ type: "activity" }]);
  }

  const segments = normalized.split("/").filter(Boolean);
  if (segments[0] === "projects" && segments[1] != null) {
    return stateWith(2, [
      { type: "projects" },
      { type: "projectDetail", projectId: safeDecode(segments[1]) },
    ]);
  }
  if (segments[0] === "s" && segments[1] != null) {
    return stateWith(0, [{ type: "home" }], [{ type: "sharedProject", token: safeDecode(segments[1]) }]);
  }
  if (segments[0] === "branch" && segments[1] != null) {
    // branchId is now a UUID string — accept any non-empty segment.
    const branchId = segments[1];
    if (branchId != null && branchId !== "") {
      return stateWith(1, [
        { type: "explore" },
        {
          type: "courseList",
          branchId,
          branchName: params.get("name") ?? "",
          branchColor: params.get("color") ?? undefined,
        },
      ]);
    }
  }
  if (segments[0] === "files" && segments[1] != null) {
    return stateWith(1, [
      { type: "explore" },
      { type: "filesList", courseCode: safeDecode(segments[1]) },
    ]);
  }

  return stateWith(0, [{ type: "home" }]);
}

/** Minimal shape check for states restored out of history.state — stale or
 * foreign entries fall back to path parsing. */
export function isNavState(value: unknown): value is SPNavState {
  if (value == null || typeof value !== "object") return false;
  const v = value as Partial<SPNavState>;
  return (
    typeof v.currentIndex === "number" &&
    v.currentIndex >= 0 &&
    v.currentIndex < 4 &&
    Array.isArray(v.stacks) &&
    v.stacks.length === 4 &&
    v.stacks.every(
      (s) =>
        Array.isArray(s) &&
        s.length > 0 &&
        typeof s[0] === "object" &&
        s[0] != null,
    ) &&
    v.stacks[0][0].type === "home" &&
    v.stacks[1][0].type === "explore" &&
    v.stacks[2][0].type === "projects" &&
    v.stacks[3][0].type === "profile" &&
    Array.isArray(v.rootStack)
  );
}
