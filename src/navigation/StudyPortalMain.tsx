import { trackPageView } from "../services/analytics";
/// The nested-navigator behaviour of study_portal_main.dart, rehoused in a
/// website shell: a full-width top bar, a labelled side rail (>=720px) or
/// bottom tabs (<720px), and destinations that scroll as documents with the
/// site footer at their end.
///
/// Three top-level destinations. Pushed routes cover the whole window on
/// phones but only the content area beside the rail on wider windows. All
/// destinations stay mounted (IndexedStack semantics) so their state and
/// scroll positions survive tab switches.
///
/// Every navigation also writes a history entry (spRouter.ts): the address
/// bar shows the visible page's path and the full navigator state rides in
/// the entry's state object, so browser back/forward pop the stacks exactly
/// like the app's own back buttons, and any screen can be deep-linked to.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useBreakpoint, hasSideNav } from "../theme/breakpoints";
import { SPSideNav, SPBottomNavBar } from "../components/nav/navbars";
import { TopBar } from "../components/nav/TopBar";
import { SPFooter } from "../components/nav/SPFooter";
import {
  isNavState,
  parsePath,
  urlFor,
  type SPNavState,
} from "./spRouter";

export type SPPage =
  | { type: "home" }
  | { type: "explore" }
  | { type: "projects" }
  | { type: "profile" }
  | { type: "seeAllPinned" }
  | { type: "seeAllRecent" }
  | { type: "seeAllBookmarked" }
  | { type: "seeAllDownloaded" }
  | { type: "courseList"; branchId: string; branchName: string; branchColor?: string }
  | { type: "filesList"; courseCode: string }
  | { type: "projectDetail"; projectId: string }
  | { type: "sharedProject"; token: string }
  | { type: "upload" }
  | { type: "request" }
  | { type: "activity" };

interface DestinationNavValue {
  push(page: SPPage): void;
  pop(): void;
  /** Switch to a root destination tab by index (0=Home, 1=Explore, 2=Projects, 3=Profile). */
  switchTab(index: number, page?: SPPage): void;
}

const DestinationNavContext = createContext<DestinationNavValue | null>(null);

/** Presentational course previews can render outside a navigation destination. */
export function useOptionalDestinationNav(): DestinationNavValue | null {
  return useContext(DestinationNavContext);
}

/** Navigator.of(context) equivalent for the page being rendered. */
export function useDestinationNav(): DestinationNavValue {
  const v = useContext(DestinationNavContext);
  if (v == null)
    throw new Error("useDestinationNav used outside a destination");
  return v;
}

const ROOTS: SPPage[] = [{ type: "home" }, { type: "explore" }, { type: "projects" }, { type: "profile" }];

const INITIAL_NAV: SPNavState = {
  currentIndex: 0,
  stacks: ROOTS.map((r) => [r]),
  rootStack: [],
};

/** First state for this mount: restore history state only if its visible
 * address matches the current browser URL; otherwise parse the URL afresh so
 * visiting /profile never gets stuck on a previously pushed /upload or /activity. */
function initialNav(): SPNavState {
  const parsed = parsePath(window.location.pathname + window.location.search);
  if (isNavState(window.history.state)) {
    const historyState = window.history.state;
    if (urlFor(historyState) === urlFor(parsed)) {
      return historyState;
    }
  }
  return parsed;
}

/**
 * The root navigator of the Flutter app (GlobalKey<NavigatorState> in
 * main.dart). Pages pushed here cover the whole window — top bar included —
 * e.g. the Activity page opened after a successful request.
 */
type RootStackListener = (stack: SPPage[]) => void;
let rootStackListener: RootStackListener | null = null;
let rootStackState: SPPage[] = [];

export const RootNavigator = {
  push(page: SPPage): void {
    rootStackState = [...rootStackState, page];
    rootStackListener?.(rootStackState);
  },
  pop(): void {
    if (rootStackState.length === 0) return;
    rootStackState = rootStackState.slice(0, -1);
    rootStackListener?.(rootStackState);
  },
};

type TabSwitchListener = (index: number, page?: SPPage) => void;
let tabSwitchListener: TabSwitchListener | null = null;
type DestinationPushListener = (page: SPPage) => void;
let destinationPushListener: DestinationPushListener | null = null;

export const TabNavigator = {
  push(page: SPPage): void {
    destinationPushListener?.(page);
  },
  switchTab(index: number, page?: SPPage): void {
    tabSwitchListener?.(index, page);
  },
};

export function StudyPortalMain({
  renderPage,
}: {
  renderPage: (page: SPPage) => ReactNode;
}) {
  const breakpoint = useBreakpoint();
  const [nav, setNav] = useState<SPNavState>(initialNav);
  // Mirror for mutations arriving outside the normal event flow (the
  // module-level RootNavigator listener).
  const navRef = useRef(nav);

  useEffect(() => { trackPageView(urlFor(nav)); }, [nav]);

  /** The single writer of navigation changes: swaps React state and records
   * the matching history entry in one step. Same-address commits (e.g. a
   * pop that leaves the state untouched) replace instead of duplicating. */
  const commit = useCallback((next: SPNavState, replace = false) => {
    navRef.current = next;
    setNav(next);
    const url = urlFor(next);
    const currentUrl = window.location.pathname + window.location.search;
    if (replace || url === currentUrl) {
      window.history.replaceState(next, "", url);
    } else {
      window.history.pushState(next, "", url);
    }
  }, []);

  // Browser back / forward: restore the state that entry carried; entries
  // from before our first write fall back to path parsing.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = isNavState(event.state)
        ? event.state
        : parsePath(window.location.pathname + window.location.search);
      navRef.current = next;
      setNav(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // A fresh deep link has no entry of ours yet — normalise the address bar
  // so reload and back/forward keep working from here on.
  useEffect(() => {
    if (!isNavState(window.history.state)) {
      window.history.replaceState(
        navRef.current,
        "",
        urlFor(navRef.current),
      );
    }
  }, []);

  const { currentIndex, stacks, rootStack } = nav;

  // One stack per destination, root page pre-pushed.
  const push = useCallback(
    (page: SPPage) => {
      const prev = navRef.current;
      commit({
        ...prev,
        stacks: ROOTS.map((root, i) => {
          const s = prev.stacks[i] ?? [root];
          return i === prev.currentIndex ? [...s, page] : s;
        }),
      });
    },
    [commit],
  );

  const pop = useCallback(() => {
    const prev = navRef.current;
    const currentStack = prev.stacks[prev.currentIndex];
    if (!currentStack || currentStack.length <= 1) return;
    commit({
      ...prev,
      stacks: prev.stacks.map((s, i) =>
        i === prev.currentIndex && s.length > 1 ? s.slice(0, -1) : s,
      ),
    });
  }, [commit]);

  const onTap = useCallback(
    (value: number) => {
      const prev = navRef.current;
      if (
        prev.currentIndex === value &&
        prev.stacks[value]?.length === 1 &&
        prev.rootStack.length === 0
      ) {
        return;
      }
      commit({
        ...prev,
        currentIndex: value,
        stacks: ROOTS.map((root, i) => {
          const s = prev.stacks[i];
          if (i === value) {
            return s && s.length === 1 && s[0]?.type === root.type ? s : [root];
          }
          return s && s.length > 0 && s[0]?.type === root.type ? s : [root];
        }),
        rootStack: [],
      });
    },
    [commit],
  );

  const switchTab = useCallback(
    (index: number, page?: SPPage) => {
      const prev = navRef.current;
      // On web view (with side nav), tab 3 (mobile Profile tab) is not in the sidebar.
      // Pushing a destination page (such as Activity) should apply to the currently active desktop tab.
      const targetIndex = hasSideNav(breakpoint) && index === 3 ? prev.currentIndex : index;
      if (page != null) {
        // Switch tab and immediately push a sub-page onto it.
        commit({
          ...prev,
          currentIndex: targetIndex,
          stacks: ROOTS.map((root, i) => {
            const s = prev.stacks[i];
            if (i === targetIndex) {
              const base = s && s.length > 0 && s[0]?.type === root.type ? s : [root];
              // Filter out transient pages like request so navigating to activity replaces the completed form
              const cleanBase = base.filter((p) => p.type !== "request");
              return [...cleanBase, page];
            }
            return s && s.length > 0 && s[0]?.type === root.type ? s : [root];
          }),
          rootStack: [],
        });
      } else {
        // Just switch tab, resetting it to its root.
        commit({
          ...prev,
          currentIndex: targetIndex,
          stacks: ROOTS.map((root, i) => {
            const s = prev.stacks[i];
            if (i === targetIndex) {
              return [root];
            }
            return s && s.length > 0 && s[0]?.type === root.type ? s : [root];
          }),
          rootStack: [],
        });
      }
    },
    [breakpoint, commit],
  );

  const navValue = useMemo(() => ({ push, pop, switchTab }), [push, pop, switchTab]);

  // Root-navigator stack (pages covering the entire window). RootNavigator
  // is a module singleton callable from anywhere (e.g. the success dialog),
  // so its updates arrive via listener and go through commit like every
  // other navigation.
  useEffect(() => {
    rootStackListener = (rootStack) =>
      commit({ ...navRef.current, rootStack: [...rootStack] });
    tabSwitchListener = (index, page) => switchTab(index, page);
    destinationPushListener = (page) => push(page);
    return () => {
      rootStackListener = null;
      tabSwitchListener = null;
      destinationPushListener = null;
    };
  }, [commit, switchTab, push]);

  const rootNavValue = useMemo(
    () => ({
      push: (p: SPPage) => RootNavigator.push(p),
      pop: () => RootNavigator.pop(),
      // Root overlay doesn't own tabs — delegate to the outer switchTab.
      switchTab: (index: number, page?: SPPage) => switchTab(index, page),
    }),
    [switchTab],
  );

  const withNav = (node: ReactNode, nav: DestinationNavValue) => (
    <DestinationNavContext.Provider value={nav}>
      {node}
    </DestinationNavContext.Provider>
  );

  /** A destination scrolls as a document; the site footer ends every page. */
  const destination = (stack: SPPage[], key: string, hidden: boolean) => {
    const page = stack[stack.length - 1];
    const isProfile = page?.type === "profile";
    return (
      <div
        key={key}
        className={`sp-destination${isProfile ? " sp-destination-profile" : ""}${hidden ? " sp-dest-hidden" : ""}`}
        style={
          hidden
            ? { visibility: "hidden", pointerEvents: "none", zIndex: 0 }
            : { zIndex: 1 }
        }
        aria-hidden={hidden}
      >
        <div className={`sp-dest-inner${isProfile ? " sp-dest-inner-profile" : ""}`}>
          {renderPage(page)}
          <SPFooter />
        </div>
      </div>
    );
  };

  // On web view (desktop/tablet rail), profile tab is disabled — switch to home
  useEffect(() => {
    if (hasSideNav(breakpoint) && nav.currentIndex === 3) {
      onTap(0);
    }
  }, [breakpoint, nav.currentIndex, onTap]);

  const stacksContent = stacks.map((stack, i) => {
    if (hasSideNav(breakpoint) && i === 3) return null;
    return destination(stack, String(i), i !== currentIndex);
  });

  // A pushed route covers the whole window (top bar included); its back /
  // close buttons must pop THIS stack, not the destination beneath it.
  const rootOverlay =
    rootStack.length > 0 ? (
      <div className="sp-root-overlay">
        {withNav(destination(rootStack, "root", false), rootNavValue)}
      </div>
    ) : null;

  // One nav context for the whole chrome: the top bar, side rail and bottom
  // tabs push onto the visible destination's stack, like Navigator.of(context)
  // from anywhere in the Flutter scaffold.
  if (!hasSideNav(breakpoint)) {
    // Phone layout: bottom tabs stay; pushed routes cover everything.
    const currentStack = stacks[currentIndex] ?? [ROOTS[currentIndex] ?? { type: "home" }];
    return withNav(
      <div className="sp-shell sp-mobile-shell">
        {currentStack.length > 1 ? (
          <div className="sp-body">{destination(currentStack, "top", false)}</div>
        ) : (
          <>
            <div className="sp-body">{stacksContent}</div>
            <SPBottomNavBar currentIndex={currentIndex} onTap={onTap} />
          </>
        )}
        {rootOverlay}
      </div>,
      navValue,
    );
  }

  const currentStack = (hasSideNav(breakpoint) && currentIndex === 3)
    ? stacks[0] ?? [ROOTS[0]]
    : stacks[currentIndex] ?? [ROOTS[currentIndex] ?? { type: "home" }];
  const activePage: SPPage =
    rootStack.length > 0
      ? rootStack[rootStack.length - 1]
      : currentStack[currentStack.length - 1];

  return withNav(
    <div className="sp-shell">
      <TopBar />
      <div className="sp-shell-row">
        <SPSideNav
          currentIndex={currentIndex}
          activePage={activePage}
          onTap={onTap}
          breakpoint={breakpoint}
        />
        <div className="sp-content-area">{stacksContent}</div>
      </div>
      {rootOverlay}
    </div>,
    navValue,
  );
}
