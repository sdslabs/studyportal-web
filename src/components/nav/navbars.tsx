/// Ports of sp_bottom_navbar.dart and sp_side_nav.dart, restyled as website
/// chrome: a labelled side rail with a contribute section, and phone tabs.
import type { ReactNode } from "react";
import type { SPBreakpoint } from "../../theme/breakpoints";
import { useDestinationNav, type SPPage } from "../../navigation/StudyPortalMain";

const DESTINATIONS = [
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
    label: "Profile",
    activeIcon: "/svgs/profile_icon_active.svg",
    inactiveIcon: "/svgs/profile_icon_inactive.svg",
  },
];

const CONTRIBUTE: { label: string; icon: string; page: SPPage }[] = [
  { label: "Upload", icon: "/svgs/upload.svg", page: { type: "upload" } },
  { label: "Request", icon: "/svgs/request.svg", page: { type: "request" } },
  { label: "Activity", icon: "/svgs/activity.svg", page: { type: "activity" } },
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
      {DESTINATIONS.map((d, i) => (
        <button
          key={d.label}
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
        className={`sp-side-tile${showLabels ? " with-label" : ""}${selected ? " selected" : ""}`}
        onClick={onClick}
        aria-current={selected ? "page" : undefined}
      >
        {icon}
        {showLabels && <span className="sp-side-label">{label}</span>}
      </button>
    </div>
  );
}

export function SPSideNav({
  currentIndex,
  onTap,
  breakpoint,
}: {
  currentIndex: number;
  onTap: (i: number) => void;
  breakpoint: SPBreakpoint;
}) {
  const showLabels = breakpoint === "expanded";
  const nav = useDestinationNav();
  return (
    <nav
      className={`sp-side-nav${showLabels ? " expanded" : ""}`}
      aria-label="Primary"
    >
      <div className="sp-side-section" />
      {DESTINATIONS.map((d, i) => (
        <SideTile
          key={d.label}
          icon={<img src={i === currentIndex ? d.activeIcon : d.inactiveIcon} alt="" />}
          label={d.label}
          selected={i === currentIndex}
          showLabels={showLabels}
          onClick={() => onTap(i)}
        />
      ))}
      {showLabels && (
        <>
          <div className="sp-side-heading">Contribute</div>
          {CONTRIBUTE.map((c) => (
            <SideTile
              key={c.label}
              icon={<img src={c.icon} alt="" />}
              label={c.label}
              showLabels={true}
              onClick={() => nav.push(c.page)}
            />
          ))}
        </>
      )}
    </nav>
  );
}
