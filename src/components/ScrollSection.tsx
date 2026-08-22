/// Port of scroll_section.dart — a white card wrapping a responsive grid of
/// branch/course cards. Column count replicates the responsive_grid package's
/// formula: floor(containerWidth / (desiredItemWidth + minSpacing)).
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

const DESIRED_ITEM_WIDTH = 160;
const MIN_SPACING = 12;

export function ScrollSection({
  title = "",
  children,
  maxHeight,
  scroll,
}: {
  title?: string;
  children: ReactNode[];
  /** Constrains the grid's height and makes it internally scrollable. */
  maxHeight?: number | null;
  scroll: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(1);

  // ResponsiveGridList: crossAxisCount = floor(width / (item + spacing)),
  // minimum of one.
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (el == null) return;
    const update = () => {
      // The responsive_grid package measures the full container width.
      setColumns(Math.max(1, Math.floor(el.clientWidth / (DESIRED_ITEM_WIDTH + MIN_SPACING))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const empty = !Array.isArray(children) || children.length === 0;
  return (
    <div className="sp-scroll-section" ref={hostRef}>
      {title !== "" && <div className="section-title">{title}</div>}
      {empty ? (
        <div className="sp-no-items">No items to display</div>
      ) : (
        <div
          className={`sp-scroll-grid${scroll && maxHeight != null ? " sp-scroll-inner-scroll" : ""}`}
          style={{
            ...(maxHeight != null ? { maxHeight } : {}),
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
