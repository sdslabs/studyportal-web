/// Ports of branch_card.dart and course_card(_view).dart.
import { useState } from "react";
import type { Branch, Course } from "../types";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { useDestinationNav } from "../navigation/StudyPortalMain";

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
      className="sp-course-card"
      style={{ background: color }}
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
        <div className="code" title={branch.name}>{branch.name}</div>
        <div className="name" title={branch.department}>{branch.department}</div>
      </div>
    </div>
  );
}

export function CourseCard({
  course,
  pinned,
  branchColor,
}: {
  course: Course;
  /** Whether this course currently has a pin. */
  pinned: boolean;
  /** Branch's uniform color (when listed inside a branch page). */
  branchColor?: string;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const nav = useDestinationNav();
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

  return (
    <div
      className="sp-course-card"
      style={{ background: cardColor }}
      onClick={() => nav.push({ type: "filesList", courseCode: course.courseCode })}
    >
      <CardPattern />
      <button
        className="sp-card-pin"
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
        <div className="code" title={course.courseCode}>{course.courseCode}</div>
        <div className="name" title={course.courseName}>{course.courseName}</div>
      </div>
    </div>
  );
}
