import { cardBackground } from "../theme/cardPalette";
/// Ports of branch_card.dart and course_card(_view).dart.
import { useState } from "react";
import type { Branch, Course } from "../types";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { useDestinationNav, useOptionalDestinationNav } from "../navigation/StudyPortalMain";

/**
 * Flutter app's 4-color checkerboard palette:
 * 0: Light Blue #3270E4
 * 1: Red #CF4141
 * 2: Royal Navy #20284C
 * 3: Green #0D891B
 */
export const SP_CARD_COLORS = [
  "#3270E4",
  "#CF4141",
  "#20284C",
  "#0D891B",
];

function CardPattern() {
  return (
    <img className="sp-course-card-pattern" src="/svgs/card_design_white38.svg" alt="" />
  );
}

export function BranchCard({
  branch,
  colorIndex = 0,
}: {
  branch: Branch;
  colorIndex?: number;
}) {
  const nav = useDestinationNav();
  const color = SP_CARD_COLORS[colorIndex % SP_CARD_COLORS.length];
  return (
    <div
      className="sp-course-card sp-branch-card"
      style={{ background: cardBackground(color) }}
      onClick={() =>
        nav.push({
          type: "courseList",
          branchId: branch.id,
          branchName: branch.name,
          branchColor: color,
        })
      }
    >
      <CardPattern />
      <div className="titles">
        <div className="code" title={branch.name}>
          <span className="code-text">{branch.name}</span>
        </div>
        <div className="name" title={branch.department}>{branch.department}</div>
      </div>
    </div>
  );
}

export const COMPONENT_BADGE: Record<string, { label: string; color: string }> = {
  PCC:   { label: "Core",           color: "#4f46e5" }, // indigo
  BSC:   { label: "Foundation",     color: "#0d9488" }, // teal
  ESC:   { label: "Foundation",     color: "#0d9488" },
  HSSC:  { label: "Foundation",     color: "#0d9488" },
  DSC:   { label: "Foundation",     color: "#0d9488" },
  MC:    { label: "Foundation",     color: "#0d9488" },
  ESSC:  { label: "Foundation",     color: "#0d9488" },
  TMI:   { label: "Foundation",     color: "#0d9488" },
  PEC:   { label: "Dept Elective",  color: "#7c3aed" }, // purple
  TEB:   { label: "Basket",         color: "#db2777" }, // pink
  OEC:   { label: "Open Elective",  color: "#059669" }, // emerald
  HSSEC: { label: "Humanities",     color: "#d97706" }, // amber
  MSC:   { label: "Minor",          color: "#be123c" }, // rose
  DHC:   { label: "Honours",        color: "#1d4ed8" }, // blue
};

export const SILENT_COMPONENTS = new Set(["PCC", "BSC", "ESC", "HSSC", "DSC", "MC", "ESSC", "TMI"]);

export type BadgePlacement = "top-left" | "eyebrow" | "inline";

export function CourseCard({
  course,
  pinned,
  branchColor,
  showSilentBadge = true,
  badgePlacement = "inline",
  tag,
  preview = false,
}: {
  course: Course;
  /** Whether this course currently has a pin. */
  pinned: boolean;
  /** Branch's uniform color (when listed inside a branch page). */
  branchColor?: string;
  /** When true (e.g. in search or all-electives grid), shows even silent badges */
  showSilentBadge?: boolean;
  /** Visual placement option for component badge: "top-left" | "eyebrow" | "inline" */
  badgePlacement?: BadgePlacement;
  /** Optional custom tag (e.g. "Sem 1") */
  tag?: string;
  /** Show the real card as a passive landing-page example. */
  preview?: boolean;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const nav = useOptionalDestinationNav();
  const [pin, setPin] = useState(pinned);
  const [busy, setBusy] = useState(false);

  // Keep in sync when the parent's pin list refreshes.
  const [lastPinnedProp, setLastPinnedProp] = useState(pinned);
  if (pinned !== lastPinnedProp) {
    setLastPinnedProp(pinned);
    setPin(pinned);
  }

  async function togglePin() {
    if (busy) return;
    setBusy(true);
    const result = await store.togglePin(course.id, !pin);
    if (result.ok) {
      snackbar(pin ? "Unpinned successfully" : "Pinned successfully");
    } else {
      const msg =
        result.message.includes("Too many requests") || result.message.includes("429")
          ? "Too many requests. Please wait a moment and try again."
          : `${pin ? "Failed to unpin" : "Failed to pin"}: ${result.message.replace(/^Error:\s*/, "")}`;
      snackbar(msg);
    }
    setPin((p) => (result.ok ? !p : p));
    setBusy(false);
  }

  // If inside a branch, all courses in that branch share the branch's uniform color.
  // Otherwise, deterministically cycle colors so pinned cards match Flutter's aesthetics.
  const cardColor =
    branchColor ??
    SP_CARD_COLORS[
      Math.abs(
        course.courseCode.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0),
      ) % SP_CARD_COLORS.length
    ];

  const hasBadge = Boolean(
    course.component && (showSilentBadge || !SILENT_COMPONENTS.has(course.component)),
  );
  const compCode = course.component ?? "";
  const compLabel = compCode ? (COMPONENT_BADGE[compCode]?.label ?? compCode) : "";
  const compTooltip = `${compCode} · ${compLabel}`;

  return (
    <div
      className="sp-course-card"
      style={{ background: cardBackground(cardColor) }}
      onClick={preview ? undefined : () => nav?.push({ type: "filesList", courseCode: course.courseCode })}
    >
      <CardPattern />

      {/* Tag or Top-Left Floating Frosted Glass Pill */}
      {tag ? (
        <span className="sp-component-badge sp-badge--top-left">
          {tag}
        </span>
      ) : (
        hasBadge && badgePlacement === "top-left" && (
          <span
            className="sp-component-badge sp-badge--top-left"
            title={compTooltip}
            data-component={compCode}
          >
            {compCode}
          </span>
        )
      )}

      <button
        className="sp-card-pin"
        disabled={preview}
        style={{ opacity: busy ? 0.5 : 1 }}
        onClick={(e) => {
          e.stopPropagation();
          void togglePin();
        }}
        aria-label={pin ? "Remove pin" : "Pin course"}
      >
        <img src={pin ? "/svgs/pin_active.svg" : "/svgs/pin_inactive.svg"} alt="" />
      </button>

      <div className="titles">
        {/* Option 2: Micro-Eyebrow Kicker above code */}
        {hasBadge && badgePlacement === "eyebrow" && (
          <span
            className="sp-component-badge sp-badge--eyebrow"
            title={compTooltip}
            data-component={compCode}
          >
            {compCode} · {compLabel}
          </span>
        )}

        <div className="code">
          <span className="code-text" title={course.courseCode}>
            {course.courseCode}
          </span>
          {/* Option 3: Inline Right-Aligned Code Chip */}
          {hasBadge && badgePlacement === "inline" && (
            <span
              className="sp-component-badge sp-badge--inline"
              title={compTooltip}
              data-component={compCode}
            >
              {compCode}
            </span>
          )}
        </div>

        <div className="name" title={course.courseName}>{course.courseName}</div>
      </div>
    </div>
  );
}
