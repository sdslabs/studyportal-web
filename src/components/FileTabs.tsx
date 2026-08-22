/// Ports of filter_tab.dart, file_tabs.dart, custom_search_bar.dart,
/// not_found_box.dart and file_scroll_section.dart.
import { useRef, useState } from "react";
import type { FileType, SPFile } from "../types";
import type { Loadable } from "../store/store";
import { FileTile } from "./FileTile";
import { useDestinationNav } from "../navigation/StudyPortalMain";

export const FILE_TYPE_TABS: { label: string; value: FileType }[] = [
  { label: "All", value: "notes" }, // index 0 handled specially in FileTabs
  { label: "Notes", value: "notes" },
  { label: "TUTs", value: "tutorial" },
  { label: "PYQs", value: "pyq" },
  { label: "Books", value: "book" },
  { label: "Other", value: "other" },
];

function Chip({
  title,
  selected,
  onClick,
}: {
  title: string;
  selected: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className={`sp-chip${selected ? " selected" : ""}`}
      onClick={onClick}
      aria-pressed={selected}
    >
      {title}
    </button>
  );
}

/// RequestedFileTabs — the file-type selector used by Upload/Request forms.
export function RequestedFileTabs({
  filetype,
}: {
  filetype: (type: FileType) => void;
}) {
  const [index, setIndex] = useState(0);
  const options: { label: string; value: FileType }[] = FILE_TYPE_TABS.slice(1);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {options.map((o, i) => (
        <span
          key={o.label}
          role="button"
          tabIndex={-1}
          style={{ cursor: "pointer", display: "inline-flex" }}
          onClick={() => {
            setIndex(i);
            filetype(o.value);
          }}
        >
          <Chip title={o.label} selected={i === index} />
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// NotFoundBox
// ---------------------------------------------------------------------------
export function NotFoundBox({ screen }: { screen: string }) {
  const nav = useDestinationNav();
  return (
    <div className="sp-not-found">
      <img src="/svgs/file_not_found.svg" alt="" />
      <div className="line1">Not able to find what you want?</div>
      <div className="line2">Request it and our team will look for “{screen}” material.</div>
      <button
        className="sp-btn-primary cta"
        onClick={() => nav.push({ type: "request" })}
      >
        Request files
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// FileScrollSection
// ---------------------------------------------------------------------------
export function FileScrollSection({
  files,
}: {
  files: React.ReactNode[];
}) {
  if (files.length === 0)
    return (
      <div className="sp-section-empty" style={{ marginBottom: 20 }}>
        <span className="big">No files found</span>
        <span>Nothing matches this filter yet.</span>
      </div>
    );
  return (
    <div className="sp-file-grid cols-2" style={{ marginBottom: 20 }}>
      {files.map((tile, i) => (
        <div key={i}>{tile}</div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CustomSearchBar + FileTabs (they share focus state in file_tabs.dart)
// ---------------------------------------------------------------------------

const TYPE_FILTERS: FileType[] = ["notes", "tutorial", "pyq", "book", "other"];

export function FileTabs({
  screen,
  allFiles,
  buildTile,
}: {
  /** Shown in the hint: e.g. the course code or "your recent files". */
  screen: string;
  /** Every approved file/tile entry for this screen. */
  allFiles: SPFile[];
  /** Builds a tile so callers can control bookmark state per file. */
  buildTile: (file: SPFile) => React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [tab, setTab] = useState(0);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = q === "" ? [] : allFiles.filter((f) => f.name.toLowerCase().includes(q));

  const visibleFiles =
    tab === 0
      ? allFiles
      : allFiles.filter((f) => f.type === TYPE_FILTERS[tab - 1]);

  return (
    <div>
      <div className="sp-search-field">
        <span className="prefix">
          <img src="/svgs/search_icon.svg" alt="" width={20} height={20} />
        </span>
        <input
          value={query}
          placeholder={`Search files in ${screen}`}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (blurTimer.current != null) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            // Allow clicks inside the results box before hiding it.
            blurTimer.current = setTimeout(() => setFocused(false), 120);
          }}
        />
      </div>

      {!focused && (
        <>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 16,
            }}
          >
            {FILE_TYPE_TABS.map((t, i) => (
              <Chip
                key={t.label}
                title={t.label}
                selected={i === tab}
                onClick={() => setTab(i)}
              />
            ))}
            <span style={{ marginLeft: "auto", alignSelf: "center", fontSize: 13, color: "var(--sp-hint-grey)" }}>
              {visibleFiles.length} {visibleFiles.length === 1 ? "file" : "files"}
            </span>
          </div>
          <div style={{ height: 18 }} />
          {/* IndexedStack semantics: only the selected pane renders. */}
          <FileScrollSection files={visibleFiles.map(buildTile)} />
        </>
      )}

      {focused && (
        <>
          <div style={{ height: 12 }} />
          {filtered.length > 0 && (
            <>
              <div className="sp-search-results-title">
                Matching files in {screen}
              </div>
              <div style={{ height: 8 }} />
              <div className="sp-search-results-box">
                {filtered.map((file) => (
                  <div key={`${file.id}-${file.name}`} style={{ width: "100%", paddingBottom: 4 }}>
                    {buildTile(file)}
                  </div>
                ))}
              </div>
            </>
          )}
          <NotFoundBox screen={screen} />
          <div style={{ height: 20 }} />
        </>
      )}
    </div>
  );
}

/** Small helper mirroring dart's `min` import usage clarity. */
export function stateOf<T>(state: Loadable<T>): T | null {
  return state.status === "loaded" ? state.data : null;
}
