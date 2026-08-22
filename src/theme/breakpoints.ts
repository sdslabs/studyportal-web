/// Port of lib/core/responsive/breakpoints.dart
import { useEffect, useState } from "react";

export type SPBreakpoint = "compact" | "medium" | "expanded";

export const BREAKPOINTS = {
  medium: 720,
  expanded: 1080,
  contentMaxWidth: 1160,
};

export function ofWidth(width: number): SPBreakpoint {
  if (width >= BREAKPOINTS.expanded) return "expanded";
  if (width >= BREAKPOINTS.medium) return "medium";
  return "compact";
}

/** Whether navigation belongs at the side rather than the bottom. */
export function hasSideNav(bp: SPBreakpoint): boolean {
  return bp !== "compact";
}

/** Whether the side navigation shows labels beside its icons. */
export function showsNavLabels(bp: SPBreakpoint): boolean {
  return bp === "expanded";
}

export function useBreakpoint(): SPBreakpoint {
  const [bp, setBp] = useState<SPBreakpoint>(() =>
    ofWidth(window.innerWidth),
  );
  useEffect(() => {
    const onResize = () => setBp(ofWidth(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return bp;
}

export function gridColumns(
  bp: SPBreakpoint,
  { compact = 1, medium = 2, expanded = 3 } = {},
): number {
  switch (bp) {
    case "compact":
      return compact;
    case "medium":
      return medium;
    case "expanded":
      return expanded;
  }
}
