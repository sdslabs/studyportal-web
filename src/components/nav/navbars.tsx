import { isAppShortcut, shortcutLabel, shortcutTargetAvailable } from "../../utils/shortcuts";
import { AccountMenu } from "./AccountMenu";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SPBreakpoint } from "../../theme/breakpoints";
import { useDestinationNav, type SPPage } from "../../navigation/StudyPortalMain";

export const MOBILE_DESTINATIONS = [
  {
    label: "Home",
    activeIcon: "/svgs/home_icon_active.svg",
    inactiveIcon: "/svgs/home_icon_inactive.svg",
  },
  {
    label: "Explore",
    activeIcon: "/svgs/explore_icon_active.svg",
    inactiveIcon: "/svgs/explore_icon_inactive.svg",
  },
  {
    label: "Projects",
    activeIcon: "/svgs/projects_icon_active.svg",
    inactiveIcon: "/svgs/projects_icon_inactive.svg",
  },
  {
    label: "Profile",
    activeIcon: "/svgs/profile_icon_active.svg",
    inactiveIcon: "/svgs/profile_icon_inactive.svg",
  },
];

export const WEB_DESTINATIONS = [
  {
    label: "Home",
    activeIcon: "/svgs/home_icon_active.svg",
    inactiveIcon: "/svgs/home_icon_inactive.svg",
  },
  {
    label: "Explore",
    activeIcon: "/svgs/explore_icon_active.svg",
    inactiveIcon: "/svgs/explore_icon_inactive.svg",
  },
  {
    label: "Projects",
    activeIcon: "/svgs/projects_icon_active.svg",
    inactiveIcon: "/svgs/projects_icon_inactive.svg",
  },
];

const CONTRIBUTE_ACTIONS: {
  label: string;
  activeIcon: string;
  inactiveIcon: string;
  page: SPPage;
}[] = [
  {
    label: "Upload",
    activeIcon: "/svgs/upload.svg",
    inactiveIcon: "/svgs/upload_inactive.svg",
    page: { type: "upload" },
  },
  {
    label: "Request",
    activeIcon: "/svgs/request.svg",
    inactiveIcon: "/svgs/request_inactive.svg",
    page: { type: "request" },
  },
  {
    label: "Activity",
    activeIcon: "/svgs/activity.svg",
    inactiveIcon: "/svgs/activity_inactive.svg",
    page: { type: "activity" },
  },
];

export function SPBottomNavBar({
  currentIndex,
  onTap,
}: {
  currentIndex: number;
  onTap: (i: number) => void;
}) {
  return (
    <nav className="sp-bottom-nav" aria-label="Primary">
      {MOBILE_DESTINATIONS.map((d, i) => (
        <button
          key={d.label}
          type="button"
          className={`sp-bottom-nav-item${i === currentIndex ? " selected" : ""}`}
          onClick={() => onTap(i)}
          aria-current={i === currentIndex ? "page" : undefined}
        >
          <img
            src={i === currentIndex ? d.activeIcon : d.inactiveIcon}
            alt=""
          />
          <span className="sp-bn-label">{d.label}</span>
        </button>
      ))}
    </nav>
  );
}

function SideTile({
  icon,
  label,
  selected,
  showLabels,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  selected?: boolean;
  showLabels: boolean;
  onClick: () => void;
}) {
  return (
    <div className="sp-side-tile-pad">
      <button
        type="button"
        className={`sp-side-tile${showLabels ? " with-label" : ""}${selected ? " selected" : ""}`}
        onClick={onClick}
        aria-current={selected ? "page" : undefined}
        aria-label={showLabels ? undefined : label}
        title={showLabels ? undefined : label}
      >
        {icon}
        {showLabels && <span className="sp-side-label">{label}</span>}
      </button>
    </div>
  );
}

export function SPSideNav({
  currentIndex,
  activePage,
  onTap,
  breakpoint,
}: {
  currentIndex: number;
  activePage?: SPPage;
  onTap: (i: number) => void;
  breakpoint: SPBreakpoint;
}) {
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const showLabels = expandedOverride ?? breakpoint === "expanded";
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isAppShortcut(event, "b") || !shortcutTargetAvailable(sidebarRef.current)) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      event.preventDefault();
      setExpandedOverride(previous => !(previous ?? breakpoint === "expanded"));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [breakpoint]);

  const nav = useDestinationNav();

  let activeKey: "home" | "explore" | "projects" | "upload" | "request" | "activity" = "home";
  if (activePage?.type === "upload") activeKey = "upload";
  else if (activePage?.type === "request") activeKey = "request";
  else if (activePage?.type === "activity") activeKey = "activity";
  else if (activePage?.type === "explore" || activePage?.type === "courseList" || activePage?.type === "filesList") activeKey = "explore";
  else if (activePage?.type === "projects" || activePage?.type === "projectDetail") activeKey = "projects";
  else if (currentIndex === 1) activeKey = "explore";
  else if (currentIndex === 2) activeKey = "projects";
  else activeKey = "home";

  return (
    <nav
      ref={sidebarRef}
      id="sp-sidebar"
      className={`sp-side-nav${showLabels ? " expanded" : ""}`}
      aria-label="Primary"
    >
      {WEB_DESTINATIONS.map((d, i) => {
        const isSelected =
          (i === 0 && activeKey === "home") ||
          (i === 1 && activeKey === "explore") ||
          (i === 2 && activeKey === "projects");
        return (
          <SideTile
            key={d.label}
            icon={<img src={isSelected ? d.activeIcon : d.inactiveIcon} alt="" />}
            label={d.label}
            selected={isSelected}
            showLabels={showLabels}
            onClick={() => onTap(i)}
          />
        );
      })}

      <div className="sp-side-divider" />
      <div className={`sp-side-heading${showLabels ? " visible" : ""}`} aria-hidden={!showLabels}>
        Contribute
      </div>
      {CONTRIBUTE_ACTIONS.map((c) => {
        const isSelected = activeKey === c.page.type;
        return (
          <SideTile
            key={c.label}
            icon={<img src={isSelected ? c.activeIcon : c.inactiveIcon} alt="" />}
            label={c.label}
            selected={isSelected}
            showLabels={showLabels}
            onClick={() => {
              if (activeKey === c.page.type) return;
              nav.push(c.page);
            }}
          />
        );
      })}
      <div className="sp-side-toggle-row">
        <button type="button" className="sp-sidebar-toggle" onClick={() => setExpandedOverride(!showLabels)}
          aria-label={showLabels ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={showLabels}
          aria-controls="sp-sidebar" aria-keyshortcuts="Control+b Meta+b" title={`${showLabels ? "Collapse sidebar" : "Expand sidebar"} (${shortcutLabel("b")})`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" />
            <path d={showLabels ? "m16 9-3 3 3 3" : "m13 9 3 3-3 3"} />
          </svg>
        </button>
      </div>
      <AccountMenu showLabels={showLabels} />
    </nav>
  );
}
