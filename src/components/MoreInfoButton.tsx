/// Port of lib/features/studymaterial/presentation/widgets/more_info_button.
import type { ReactNode } from "react";

export function MoreInfoButton({
  info,
  icon,
  onTap,
}: {
  info: string;
  icon: ReactNode;
  onTap: () => void;
}) {
  return (
    <div className="sp-more-info" onClick={onTap}>
      <span>{info}</span>
      <span className="icon-slot">{icon}</span>
    </div>
  );
}

/// The right_caret.svg asset inside a 16x16 slot (BoxFit.contain → 8.7x16).
export function RightCaret({ box = 16 }: { box?: number }) {
  return (
    <img
      src="/svgs/right_caret.svg"
      alt=""
      style={{ height: box, width: "auto", display: "block" }}
    />
  );
}

/** Pinned section passes an explicitly sized caret: width 6, height 11.
 *  (Rendered inline in HomeSections.tsx; kept here for reference.) */

/** Pinned section passes an explicitly sized caret: width 6, height 11. */
export function RightCaretExact({ width, height }: { width: number; height: number }) {
  return <img src="/svgs/right_caret.svg" alt="" style={{ width, height }} />;
}
