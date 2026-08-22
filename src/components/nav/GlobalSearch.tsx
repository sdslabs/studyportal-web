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
import { useDestinationNav } from "../../navigation/StudyPortalMain";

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

export function GlobalSearch() {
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

    const courses: Hit[] = [];
    for (const c of catalog.courses) {
      if (
        c.courseCode.toLowerCase().includes(q) ||
        c.courseName.toLowerCase().includes(q)
      ) {
        courses.push({ kind: "course", course: c });
        if (courses.length >= 6) break;
      }
    }
    const branches: Hit[] = [];
    for (const b of catalog.branches) {
      if (
        b.name.toLowerCase().includes(q) ||
        b.department.toLowerCase().includes(q)
      ) {
        branches.push({ kind: "branch", branch: b });
        if (branches.length >= 4) break;
      }
    }

    const seen = new Set<number>();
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
    if (hit.kind === "course") {
      nav.push({ type: "filesList", courseCode: hit.course.courseCode });
    } else if (hit.kind === "branch") {
      nav.push({
        type: "courseList",
        branchId: hit.branch.id,
        branchName: hit.branch.name,
      });
    } else {
      nav.push({ type: "filesList", courseCode: hit.file.courseCode });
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
          placeholder="Search departments, courses or files"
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
                    return (
                      <button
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
                              ? `Semester ${hit.course.semester}`
                              : hit.kind === "branch"
                                ? hit.branch.department
                                : hit.file.courseCode}
                          </span>
                        </span>
                      </button>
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
