import { isAppShortcut, shortcutLabel, shortcutTargetAvailable } from "../../utils/shortcuts";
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
let catalogOwner: unknown;
let catalogController: AbortController | null = null;
function loadCatalog(owner: unknown) {
  if (catalogOwner !== owner) { catalogController?.abort(); catalogOwner = owner; catalogPromise = null; }
  if (catalogPromise == null) {
    const controller = new AbortController();
    catalogController = controller;
    catalogPromise = (async () => {
      const branches = await remoteDataSource.fetchBranches(controller.signal);
      const lists: Course[][] = new Array(branches.length);
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(4, branches.length) }, async () => {
        while (next < branches.length) {
          controller.signal.throwIfAborted();
          const index = next++;
          lists[index] = await remoteDataSource.fetchCourses(branches[index].id, undefined, controller.signal);
        }
      }));
      const rawCourses = lists.flat();
      const seenCodes = new Set<string>();
      const courses: Course[] = [];
      for (const c of rawCourses) {
        if (!seenCodes.has(c.courseCode)) {
          seenCodes.add(c.courseCode);
          courses.push(c);
        }
      }
      return { branches, courses };
    })();
    const pending = catalogPromise;
    void pending.catch(() => {
      controller.abort();
      // Allow a retry after a failure.
      if (catalogPromise === pending) catalogPromise = null;
    });
  }
  return catalogPromise;
}

export async function findCourseByCode(courseCode: string, owner: unknown): Promise<Course | null> {
  const catalog = await loadCatalog(owner);
  return catalog.courses.find(course => course.courseCode === courseCode) ?? null;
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
  const owner = store.getPins;
  const [loaded, setLoaded] = useState<{ owner: unknown; data: { branches: Branch[]; courses: Course[] } } | null>(null);
  const catalog = loaded && loaded.owner === owner ? loaded.data : null;
  const [failure, setFailure] = useState<{ owner: unknown; message: string } | null>(null);
  const error = failure && failure.owner === owner ? failure.message : null;
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isAppShortcut(event, "k") || !shortcutTargetAvailable(inputRef.current)) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);


  useEffect(() => {
    if (!open || catalog != null) return;
    let cancelled = false;
    setFailure(null);
    void loadCatalog(owner).then(
      data => { if (!cancelled) setLoaded({ owner, data }); },
      error => { if (!cancelled) setFailure({ owner, message: error instanceof Error ? error.message : String(error) }); },
    );
    return () => {
      cancelled = true;
    };
  }, [open, catalog, owner, attempt]);

  const q = query.trim().toLowerCase();

  const groups = useMemo(() => {
    if (q.length === 0 || catalog == null)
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
    if (!open || q.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && flat[active] != null && q.length > 0) {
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
          placeholder={placeholder ?? "Search departments, courses or your files..."}
          aria-label="Search StudyPortal"
          aria-keyshortcuts="Control+k Meta+k"
          title={`Search (${shortcutLabel("k")})`}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query === "" && <kbd className="sp-search-shortcut" aria-hidden="true">{shortcutLabel("k")}</kbd>}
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

      {open && q.length > 0 && (
        <div className="sp-gsearch-panel" role="listbox">
          {error ? (
            <div className="sp-gsearch-hint" role="alert">
              Unable to load catalogue. {error}
              <button type="button" className="sp-text-btn" onClick={() => setAttempt(n => n + 1)}>Retry search</button>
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
                            {isPinned ? (
                              <svg width="15" height="15" viewBox="0 0 17 17" fill="currentColor" aria-hidden="true">
                                <path d="M16.3851 7.12501L12.2078 11.3164C12.564 12.3063 12.7117 13.9641 11.1773 16.0039C11.07 16.1473 10.933 16.2659 10.7756 16.3515C10.6183 16.4372 10.4443 16.4878 10.2656 16.5C10.2359 16.5 10.207 16.5 10.1773 16.5C10.0131 16.5 9.8504 16.4677 9.69866 16.4048C9.54691 16.3419 9.40904 16.2498 9.29293 16.1336L5.52262 12.3594L2.19215 15.6922C2.07488 15.8095 1.91582 15.8754 1.74997 15.8754C1.58411 15.8754 1.42505 15.8095 1.30778 15.6922C1.1905 15.5749 1.12462 15.4159 1.12462 15.25C1.12462 15.0842 1.1905 14.9251 1.30778 14.8078L4.64059 11.4774L0.867153 7.70391C0.743121 7.57973 0.646632 7.43081 0.583969 7.26686C0.521305 7.10291 0.49387 6.9276 0.503451 6.75235C0.513032 6.57709 0.559413 6.40582 0.639575 6.24968C0.719738 6.09354 0.831885 5.95603 0.968715 5.8461C2.95465 4.24376 4.85543 4.5586 5.68747 4.81954L9.87496 0.617194C9.99104 0.501091 10.1289 0.408991 10.2805 0.346154C10.4322 0.283318 10.5948 0.250977 10.759 0.250977C10.9231 0.250977 11.0857 0.283318 11.2374 0.346154C11.389 0.408991 11.5269 0.501091 11.6429 0.617194L16.3843 5.35782C16.6187 5.59211 16.7504 5.90987 16.7506 6.24125C16.7507 6.57263 16.6193 6.89051 16.3851 7.12501Z" />
                              </svg>
                            ) : (
                              <svg width="15" height="15" viewBox="0 0 17 17" fill="currentColor" aria-hidden="true">
                                <path d="M16.3844 5.35703L11.643 0.616401C11.5269 0.500297 11.3891 0.408197 11.2374 0.345361C11.0858 0.282525 10.9232 0.250183 10.759 0.250183C10.5949 0.250183 10.4323 0.282525 10.2806 0.345361C10.1289 0.408197 9.99112 0.500297 9.87504 0.616401L5.6852 4.81953C4.85239 4.55859 2.95083 4.24374 0.966451 5.84609C0.829674 5.95607 0.717591 6.09363 0.637498 6.2498C0.557405 6.40597 0.511098 6.57726 0.501591 6.75251C0.492084 6.92776 0.51959 7.10306 0.582319 7.26698C0.645047 7.4309 0.741593 7.57977 0.86567 7.7039L4.64067 11.4773L1.30786 14.8078C1.19058 14.9251 1.1247 15.0841 1.1247 15.25C1.1247 15.4158 1.19058 15.5749 1.30786 15.6922C1.42513 15.8095 1.58419 15.8753 1.75004 15.8753C1.9159 15.8753 2.07496 15.8095 2.19223 15.6922L5.5227 12.3594L9.29536 16.132C9.41134 16.2485 9.54915 16.3409 9.7009 16.4041C9.85265 16.4672 10.0154 16.4998 10.1797 16.5C10.2094 16.5 10.2383 16.5 10.268 16.5C10.4462 16.4876 10.6196 16.4371 10.7766 16.3518C10.9335 16.2664 11.0702 16.1483 11.1774 16.0055C12.7118 13.9664 12.5641 12.3086 12.2079 11.318L16.3852 7.12499C16.5013 7.00887 16.5933 6.87101 16.6561 6.71931C16.7188 6.56761 16.7511 6.40503 16.751 6.24085C16.751 6.07667 16.7185 5.91412 16.6556 5.76247C16.5927 5.61082 16.5006 5.47305 16.3844 5.35703ZM15.5 6.2414L11.0258 10.7305C10.9334 10.8232 10.8725 10.9426 10.8516 11.0719C10.8307 11.2011 10.8509 11.3336 10.9094 11.4508C11.6485 12.9297 10.7688 14.4656 10.1797 15.2492L1.75004 6.81875C2.69379 6.05781 3.59692 5.85703 4.28754 5.85703C4.72577 5.85104 5.16038 5.93701 5.56333 6.10937C5.68088 6.1682 5.814 6.18847 5.94374 6.16729C6.07348 6.14611 6.19324 6.08456 6.28598 5.9914L10.7594 1.49999L15.5 6.24062V6.2414Z" />
                              </svg>
                            )}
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
