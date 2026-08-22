/// Ports of branch_card.dart and course_card(_view).dart.
import { useState } from "react";
import type { Branch, Course } from "../types";
import { SP_COLOR_LIST } from "../theme/constants";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { useDestinationNav } from "../navigation/StudyPortalMain";

function CardPattern() {
  return (
    <img className="sp-course-card-pattern" src="/svgs/card_design_white38.svg" alt="" />
  );
}

export function BranchCard({ branch }: { branch: Branch }) {
  const nav = useDestinationNav();
  return (
    <div
      className="sp-course-card"
      style={{ background: SP_COLOR_LIST[branch.id % 4] }}
      onClick={() => nav.push({ type: "courseList", branchId: branch.id, branchName: branch.name })}
    >
      <CardPattern />
      <div className="titles">
        <div className="code">{branch.name}</div>
        <div className="name">{branch.department}</div>
      </div>
    </div>
  );
}

export function CourseCard({
  course,
  pinned,
}: {
  course: Course;
  /** Whether this course currently has a pin. */
  pinned: boolean;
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
      snackbar(
        `${pin ? "Failed to unpin" : "Failed to pin"}: ${result.message}`,
      );
    }
    setPin((p) => (result.ok ? !p : p));
    setBusy(false);
  }

  return (
    <div
      className="sp-course-card"
      style={{ background: SP_COLOR_LIST[course.branchId % 4] }}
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
        <div className="code">{course.courseCode}</div>
        <div className="name">{course.courseName}</div>
      </div>
    </div>
  );
}
