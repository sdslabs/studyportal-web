/// Global header search: departments, courses and the user's own files from
/// anywhere in the site — the studocu-style omnibox. Results open with
/// Enter / click; ArrowUp / ArrowDown move through them.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { remoteDataSource } from "../../api/remoteDataSource";
import { useStore } from "../../store/store";
import type { Branch, Course, SPFile } from "../../types";
import { FileIcons } from "../FileIcons";
import { COMPONENT_BADGE } from "../Cards";
import { useDestinationNav } from "../../navigation/StudyPortalMain";
import { useSPSnackbar } from "../../services/snackbar";

interface CourseHit {
  kind: "course";
  course: Course;
}
interface BranchHit {
  kind: "branch";
  branch: Branch;
}
interface FileHit {
  kind: "file";
  file: SPFile;
}
type Hit = CourseHit | BranchHit | FileHit;

/** Departments + every course, fetched once per session. */
let catalogPromise: Promise<{ branches: Branch[]; courses: Course[] }> | null =
  null;
function loadCatalog() {
  if (catalogPromise == null) {
    catalogPromise = (async () => {
      const branches = await remoteDataSource.fetchBranches();
      const courses = (
        await Promise.all(
          branches.map((b) => remoteDataSource.fetchCourses(b.id)),
        )
      ).flat();
      return { branches, courses };
    })();
    catalogPromise.catch(() => {
      // Allow a retry after a failure.
      catalogPromise = null;
    });
  }
  return catalogPromise;
}

function highlight(text: string, q: string) {
  const idx = q === "" ? -1 : text.toLowerCase().indexOf(q);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function GlobalSearch({
  placeholder,
}: {
  placeholder?: string;
} = {}) {
  const store = useStore();
  const nav = useDestinationNav();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<{
    branches: Branch[];
    courses: Course[];
  } | null>(null);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || catalog != null) return;
    let cancelled = false;
    void loadCatalog().then((c) => {
      if (!cancelled) setCatalog(c);
    });
    return () => {
      cancelled = true;
    };
  }, [open, catalog]);

  const q = query.trim().toLowerCase();

  const groups = useMemo(() => {
    if (q.length < 2 || catalog == null)
      return [] as { title: string; hits: Hit[] }[];

    const scoredCourses: { score: number; course: Course }[] = [];
    for (const c of catalog.courses) {
      const code = c.courseCode.toLowerCase();
      const name = c.courseName.toLowerCase();
      let score = -1;
      if (code.startsWith(q)) {
        score = 1;
      } else if (code.includes(q)) {
        score = 2;
      } else if (name.startsWith(q)) {
        score = 3;
      } else if (name.includes(` ${q}`) || name.includes(`(${q}`)) {
        score = 4;
      } else if (name.includes(q)) {
        score = 5;
      }

      if (score > 0) {
        scoredCourses.push({ score, course: c });
      }
    }
    scoredCourses.sort(
      (a, b) => a.score - b.score || a.course.courseCode.localeCompare(b.course.courseCode),
    );
    const courses: Hit[] = scoredCourses
      .slice(0, 6)
      .map((sc) => ({ kind: "course", course: sc.course }));

    const scoredBranches: { score: number; branch: Branch }[] = [];
    for (const b of catalog.branches) {
      const name = b.name.toLowerCase();
      const dept = b.department.toLowerCase();
      let score = -1;
      if (name.startsWith(q)) {
        score = 1;
      } else if (name.includes(q)) {
        score = 2;
      } else if (dept.startsWith(q)) {
        score = 3;
      } else if (dept.includes(` ${q}`)) {
        score = 4;
      } else if (dept.includes(q)) {
        score = 5;
      }

      if (score > 0) {
        scoredBranches.push({ score, branch: b });
      }
    }
    scoredBranches.sort(
      (a, b) => a.score - b.score || a.branch.name.localeCompare(b.branch.name),
    );
    const branches: Hit[] = scoredBranches
      .slice(0, 4)
      .map((sb) => ({ kind: "branch", branch: sb.branch }));

    const seen = new Set<string>();
    const files: Hit[] = [];
    const pools = [
      store.recentFiles.status === "loaded" ? store.recentFiles.data : [],
      store.bookmarks.status === "loaded" ? store.bookmarks.data : [],
      store.downloads.status === "loaded" ? store.downloads.data : [],
    ];
    for (const pool of pools) {
      for (const f of pool) {
        if (seen.has(f.id)) continue;
        seen.add(f.id);
        if (
          f.name.toLowerCase().includes(q) ||
          f.courseCode.toLowerCase().includes(q)
        ) {
          files.push({ kind: "file", file: f });
          if (files.length >= 4) break;
        }
      }
      if (files.length >= 4) break;
    }

    return [
      { title: "Courses", hits: courses },
      { title: "Departments", hits: branches },
      { title: "Your files", hits: files },
    ].filter((g) => g.hits.length > 0);
  }, [q, catalog, store.recentFiles, store.bookmarks, store.downloads]);

  const flat = useMemo(() => groups.flatMap((g) => g.hits), [groups]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  function openHit(hit: Hit) {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    // Switch to Explore tab (tab 1) where courses and departments live
    if (hit.kind === "course") {
      nav.switchTab(1, { type: "filesList", courseCode: hit.course.courseCode });
    } else if (hit.kind === "branch") {
      nav.switchTab(1, {
        type: "courseList",
        branchId: hit.branch.id,
        branchName: hit.branch.name,
      });
    } else {
      nav.switchTab(1, { type: "filesList", courseCode: hit.file.courseCode });
    }
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && flat[active] != null && q.length >= 2) {
      e.preventDefault();
      openHit(flat[active]);
    }
  }

  const snackbar = useSPSnackbar();
  const pinnedIds = useMemo(
    () =>
      new Set(
        store.pins.status === "loaded" ? store.pins.data.map((p) => p.id) : [],
      ),
    [store.pins],
  );

  let rowIndex = -1;

  return (
    <div className="sp-gsearch" ref={rootRef}>
      <div className={`sp-search-field sp-gsearch-field${open ? " focused" : ""}`}>
        <span className="prefix">
          <img src="/svgs/search_icon.svg" alt="" width={20} height={20} />
        </span>
        <input
          ref={inputRef}
          value={query}
          placeholder={placeholder ?? "Search departments, courses or files..."}
          aria-label="Search StudyPortal"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query !== "" && (
          <button
            className="sp-gsearch-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        )}
      </div>

      {open && (
        <div className="sp-gsearch-panel" role="listbox">
          {q.length < 2 ? (
            <div className="sp-gsearch-hint">
              Type at least two characters — try a course code like MA-201,
              a department, or a file you recently opened.
            </div>
          ) : flat.length === 0 ? (
            <div className="sp-gsearch-hint">
              {catalog == null
                ? "Loading catalogue…"
                : `No matches for “${query.trim()}”. You can request missing material from your profile page.`}
            </div>
          ) : (
            <>
              {groups.map((g) => (
                <div key={g.title} className="sp-gsearch-group">
                  <div className="sp-gsearch-group-title">{g.title}</div>
                  {g.hits.map((hit) => {
                    rowIndex += 1;
                    const i = rowIndex;
                    const selected = i === active;
                    const isPinned = hit.kind === "course" && pinnedIds.has(hit.course.id);
                    return (
                      <div
                        key={
                          hit.kind === "course"
                            ? `c${hit.course.id}`
                            : hit.kind === "branch"
                              ? `b${hit.branch.id}`
                              : `f${hit.file.id}`
                        }
                        role="option"
                        aria-selected={selected}
                        className={`sp-gsearch-item${selected ? " active" : ""}`}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => openHit(hit)}
                      >
                        {hit.kind === "file" ? (
                          <FileIcons fileType={hit.file.type} />
                        ) : (
                          <span
                            className="sp-gsearch-badge"
                            style={{
                              background:
                                hit.kind === "branch"
                                  ? "var(--sp-royal-blue)"
                                  : "var(--sp-light-blue)",
                            }}
                            aria-hidden="true"
                          >
                            {hit.kind === "branch" ? "DEPT" : "CRS"}
                          </span>
                        )}
                        <span className="texts">
                          <span className="main">
                            {hit.kind === "course"
                              ? highlight(hit.course.courseCode + " · " + hit.course.courseName, q)
                              : hit.kind === "branch"
                                ? highlight(hit.branch.name, q)
                                : highlight(hit.file.name, q)}
                          </span>
                          <span className="sub">
                            {hit.kind === "course"
                              ? hit.course.component
                                ? `${COMPONENT_BADGE[hit.course.component]?.label ?? hit.course.component} · ${hit.course.semester === 0 ? "Elective" : `Semester ${hit.course.semester}`}`
                                : hit.course.semester === 0
                                  ? "Elective"
                                  : `Semester ${hit.course.semester}`
                              : hit.kind === "branch"
                                ? hit.branch.department
                                : hit.file.courseCode}
                          </span>
                        </span>
                        {hit.kind === "course" && (
                          <button
                            type="button"
                            className={`sp-gsearch-pin-btn${isPinned ? " pinned" : ""}`}
                            title={isPinned ? "Unpin course" : "Pin course"}
                            aria-label={isPinned ? `Unpin ${hit.course.courseCode}` : `Pin ${hit.course.courseCode}`}
                            onClick={async (e) => {
                              e.stopPropagation();
                              const res = await store.togglePin(hit.course.id, !isPinned);
                              if (res.ok) {
                                snackbar(isPinned ? "Unpinned successfully" : "Pinned successfully");
                              } else {
                                const msg =
                                  res.message.includes("Too many requests") || res.message.includes("429")
                                    ? "Too many requests. Please wait a moment and try again."
                                    : `${isPinned ? "Failed to unpin" : "Failed to pin"}: ${res.message.replace(/^Error:\s*/, "")}`;
                                snackbar(msg);
                              }
                            }}
                          >
                            <img
                              src={isPinned ? "/svgs/pin_active.svg" : "/svgs/pin_inactive.svg"}
                              alt=""
                              width={16}
                              height={16}
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
              <div className="sp-gsearch-foot">Enter opens the highlighted result</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
