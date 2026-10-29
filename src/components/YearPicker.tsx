import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** Calendar-style year selection without month or day fields. */
export function YearPicker({ value, onChange, min, max }: {
  value: string;
  onChange: (year: string) => void;
  min: number;
  max: number;
}) {
  const [open, setOpen] = useState(false);
  const [decade, setDecade] = useState(() => Math.floor(Number(value || max) / 10) * 10);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 320 });
  const id = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!trigger.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const width = Math.min(320, anchor.width || 320, window.innerWidth - 24);
      const height = calendar.current?.offsetHeight || 210;
      const below = anchor.bottom + 6;
      setPosition({
        width,
        left: Math.max(12, Math.min(anchor.left, window.innerWidth - width - 12)),
        top: Math.max(12, Math.min(
          below + height <= window.innerHeight - 12 ? below : anchor.top - height - 6,
          window.innerHeight - height - 12,
        )),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node) && !calendar.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="sp-year-picker" ref={root}>
      <button ref={trigger} type="button" className="sp-input sp-year-trigger"
        aria-label="Material year" aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
        onClick={() => {
          setDecade(Math.floor(Number(value || max) / 10) * 10);
          setOpen(!open);
        }}>
        <span>{value || "Select year"}</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 11h18M8 15h2m4 0h2" />
        </svg>
      </button>
      {open && createPortal(
        <div ref={calendar} id={id} style={position} className="sp-year-calendar" role="dialog" aria-label="Choose material year">
          <div className="sp-year-calendar-heading">
            <button type="button" aria-label="Previous decade" disabled={decade <= min}
              onClick={() => setDecade(d => d - 10)}>‹</button>
            <span aria-live="polite">{decade}–{decade + 9}</span>
            <button type="button" aria-label="Next decade" disabled={decade + 10 > max}
              onClick={() => setDecade(d => d + 10)}>›</button>
          </div>
          <div className="sp-year-grid" role="group" aria-label="Years">
            {Array.from({ length: 12 }, (_, index) => decade - 1 + index).map(year => (
              <button type="button" key={year} disabled={year < min || year > max}
                aria-pressed={value === String(year)} onClick={() => {
                  onChange(String(year));
                  setOpen(false);
                  trigger.current?.focus();
                }}>{year}</button>
            ))}
          </div>
        </div>, document.body,
      )}
    </div>
  );
}
