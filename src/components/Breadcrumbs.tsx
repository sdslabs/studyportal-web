/// Website wayfinding: clickable ancestor trail ending in the current page.
export interface Crumb {
  label: string;
  onClick?: () => void;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="sp-crumbs" aria-label="Breadcrumb">
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${c.label}-${i}`} style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            {i > 0 && (
              <span className="sep" aria-hidden="true">
                /
              </span>
            )}
            {last || c.onClick == null ? (
              <span className={last ? "current" : undefined} title={c.label}>
                {c.label}
              </span>
            ) : (
              <button onClick={c.onClick}>{c.label}</button>
            )}
          </span>
        );
      })}
    </nav>
  );
}
