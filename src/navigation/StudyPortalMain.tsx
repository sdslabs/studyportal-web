/// The nested-navigator behaviour of study_portal_main.dart, rehoused in a
/// website shell: a full-width top bar, a labelled side rail (>=720px) or
/// bottom tabs (<720px), and destinations that scroll as documents with the
/// site footer at their end.
///
/// Three top-level destinations. Pushed routes cover the whole window on
/// phones but only the content area beside the rail on wider windows. All
/// destinations stay mounted (IndexedStack semantics) so their state and
/// scroll positions survive tab switches.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useBreakpoint, hasSideNav } from "../theme/breakpoints";
import { SPSideNav, SPBottomNavBar } from "../components/nav/navbars";
import { TopBar } from "../components/nav/TopBar";
import { SPFooter } from "../components/nav/SPFooter";

export type SPPage =
  | { type: "home" }
  | { type: "explore" }
  | { type: "profile" }
  | { type: "seeAllPinned" }
  | { type: "seeAllRecent" }
  | { type: "seeAllBookmarked" }
  | { type: "seeAllDownloaded" }
  | { type: "courseList"; branchId: number; branchName: string }
  | { type: "filesList"; courseCode: string }
  | { type: "upload" }
  | { type: "request" }
  | { type: "activity" };

interface DestinationNavValue {
  push(page: SPPage): void;
  pop(): void;
}

const DestinationNavContext = createContext<DestinationNavValue | null>(null);

/** Navigator.of(context) equivalent for the page being rendered. */
export function useDestinationNav(): DestinationNavValue {
  const v = useContext(DestinationNavContext);
  if (v == null)
    throw new Error("useDestinationNav used outside a destination");
  return v;
}

const ROOTS: SPPage[] = [{ type: "home" }, { type: "explore" }, { type: "profile" }];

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

export function StudyPortalMain({
  renderPage,
}: {
  renderPage: (page: SPPage) => ReactNode;
}) {
  const breakpoint = useBreakpoint();
  const [currentIndex, setCurrentIndex] = useState(0);
  // One stack per destination, root page pre-pushed.
  const [stacks, setStacks] = useState<SPPage[][]>(() =>
    ROOTS.map((r) => [r]),
  );

  const push = useCallback(
    (page: SPPage) => {
      setStacks((prev) =>
        prev.map((s, i) => (i === currentIndex ? [...s, page] : s)),
      );
    },
    [currentIndex],
  );

  const pop = useCallback(() => {
    setStacks((prev) =>
      prev.map((s, i) => (i === currentIndex && s.length > 1 ? s.slice(0, -1) : s)),
    );
  }, [currentIndex]);

  const onTap = useCallback(
    (value: number) => {
      // Tapping the destination already shown returns it to its root.
      if (value === currentIndex) {
        setStacks((prev) => prev.map((s, i) => (i === value ? s.slice(0, 1) : s)));
        return;
      }
      setCurrentIndex(value);
    },
    [currentIndex],
  );

  const navValue = useMemo(() => ({ push, pop }), [push, pop]);

  // Root-navigator stack (pages covering the entire window).
  const [rootStack, setRootStack] = useState<SPPage[]>([]);
  useEffect(() => {
    rootStackListener = (s) => setRootStack([...s]);
    return () => {
      rootStackListener = null;
    };
  }, []);

  const rootNavValue = useMemo(
    () => ({
      push: (p: SPPage) => RootNavigator.push(p),
      pop: () => RootNavigator.pop(),
    }),
    [],
  );

  const withNav = (node: ReactNode, nav: DestinationNavValue) => (
    <DestinationNavContext.Provider value={nav}>
      {node}
    </DestinationNavContext.Provider>
  );

  /** A destination scrolls as a document; the site footer ends every page. */
  const destination = (stack: SPPage[], key: string, hidden: boolean) => (
    <div
      key={key}
      className="sp-destination"
      style={hidden ? { visibility: "hidden" } : undefined}
      aria-hidden={hidden}
    >
      <div className="sp-dest-inner">
        {renderPage(stack[stack.length - 1])}
        <SPFooter />
      </div>
    </div>
  );

  const stacksContent = stacks.map((stack, i) =>
    destination(stack, String(i), i !== currentIndex),
  );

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
    const currentStack = stacks[currentIndex];
    return withNav(
      <div className="sp-shell">
        <TopBar />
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

  return withNav(
    <div className="sp-shell">
      <TopBar />
      <div className="sp-shell-row">
        <SPSideNav
          currentIndex={currentIndex}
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
