/// Ports of file_tile.dart / file_tile_view.dart / more_vertical_dots.dart /
/// sp_pop_up_menu_item.dart.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SPFile } from "../types";
import { localFileStore, remoteDataSource } from "../api/remoteDataSource";
import { getIsDownloading, useStore } from "../store/store";
import {
  useDownloadSnackbar,
  useSPSnackbar,
} from "../services/snackbar";
import { FileIcons } from "./FileIcons";
import { useUIHost } from "./uiHost";

export function FileTile({
  file,
  isBookmarked,
  bookmarkReady = true,
  showCourse = false,
  courseOnTop = false,
  onRemoveFromProject,
}: {
  file: SPFile;
  isBookmarked: boolean;
  bookmarkReady?: boolean;
  /** Shows the course code under the name (lists that mix courses). */
  showCourse?: boolean;
  /** Shows the course code on top in bold, and filename underneath (Recent style). */
  courseOnTop?: boolean;
  /** Optional callback to remove file from current project when displayed in project view */
  onRemoveFromProject?: (file: SPFile) => void;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const downloadSnack = useDownloadSnackbar();
  const uiHost = useUIHost();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const opening = useRef<AbortController | null>(null);
  useEffect(() => () => opening.current?.abort(), []);

  // Likes state with optimistic update & debounce
  const [likesCount, setLikesCount] = useState(file.likesCount ?? 0);
  const [liked, setLiked] = useState(file.likedByMe ?? false);
  const likePending = useRef(false);

  useEffect(() => {
    setLikesCount(file.likesCount ?? 0);
    setLiked(file.likedByMe ?? false);
  }, [file.likesCount, file.likedByMe]);

  useEffect(() => {
    const handleLikeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ fileId: string; likesCount: number; likedByMe: boolean }>).detail;
      if (detail && detail.fileId === file.id) {
        setLikesCount(detail.likesCount);
        setLiked(detail.likedByMe);
      }
    };
    window.addEventListener("sp-file-like-changed", handleLikeChange);
    return () => window.removeEventListener("sp-file-like-changed", handleLikeChange);
  }, [file.id]);

  async function handleToggleLike(e: React.MouseEvent) {
    e.stopPropagation();
    if (likePending.current) return;
    likePending.current = true;

    const prevLiked = liked;
    const prevCount = likesCount;
    const nextLiked = !prevLiked;
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);

    setLiked(nextLiked);
    setLikesCount(nextCount);

    // Optimistically update all other tiles & sections displaying this file
    window.dispatchEvent(
      new CustomEvent("sp-file-like-changed", {
        detail: { fileId: file.id, likesCount: nextCount, likedByMe: nextLiked },
      }),
    );

    try {
      const res = await store.toggleLike(file.id);
      if (res.ok && res.likesCount != null && res.likedByMe != null) {
        setLikesCount(res.likesCount);
        setLiked(res.likedByMe);
      } else {
        setLiked(prevLiked);
        setLikesCount(prevCount);
        window.dispatchEvent(
          new CustomEvent("sp-file-like-changed", {
            detail: { fileId: file.id, likesCount: prevCount, likedByMe: prevLiked },
          }),
        );
        snackbar(res.message || "Failed to update like");
      }
    } catch {
      setLiked(prevLiked);
      setLikesCount(prevCount);
      window.dispatchEvent(
        new CustomEvent("sp-file-like-changed", {
          detail: { fileId: file.id, likesCount: prevCount, likedByMe: prevLiked },
        }),
      );
      snackbar("Failed to update like");
    } finally {
      likePending.current = false;
    }
  }

  // The tap on the tile itself: open the in-page PDF preview modal
  // and record the document in recent files.
  function openFile() {
    if (!getIsDownloading()) {
      void store.setRecent(file);
      uiHost.openPreview(file);
    } else {
      snackbar("A file is already downloading");
    }
  }

  async function download() {
    if (getIsDownloading()) { snackbar("A file is already downloading"); return; }
    downloadSnack.show(`Downloading ${file.name}`, 0, store.cancelDownload);
    const result = await store.downloadWithProgress(file, (p) => {
      downloadSnack.show(`Downloading ${file.name}`, p, store.cancelDownload);
    });
    downloadSnack.hide();
    if (result.ok) {
      snackbar(`Downloaded ${file.name} successfully`);
      await store.setRecent(file);
      void store.getDownloads(); // refreshDownloads()
    } else {
      const cleanMsg = result.message
        ? result.message
            .replace(/^Error:\s*/i, "")
            .replace(/^Failed to download file:\s*/i, "")
            .replace(/^TypeError:\s*/i, "")
            .trim()
        : "Unable to download file";
      snackbar(`Download failed: ${cleanMsg || "Please check your connection and try again"}`);
    }
  }

  async function toggleBookmarkAction() {
    if (!bookmarkReady || bookmarkBusy) return;
    setBookmarkBusy(true);
    try {
      const result = await store.toggleBookmark(file.id, !isBookmarked);
      if (result.ok) {
        snackbar(isBookmarked ? "Bookmark removed successfully" : "Bookmark added successfully");
      } else {
        const msg = result.message.includes("Too many requests") || result.message.includes("429")
          ? "Too many requests. Please wait a moment and try again."
          : `${isBookmarked ? "Failed to remove bookmark" : "Failed to bookmark"}: ${result.message.replace(/^Error:\s*/, "")}`;
        snackbar(msg);
      }
    } catch {
      snackbar("Unable to update bookmark. Please try again.");
    } finally {setBookmarkBusy(false);}
  }

  return (
    <div className="sp-file-tile" onClick={() => void openFile()}>
      <FileIcons fileType={file.type} />
      <div className="file-meta">
        {courseOnTop && file.courseCode ? (
          <>
            <span className="file-course-top" title={file.courseCode}>
              {file.courseCode}
            </span>
            <div className="file-sub-row">
              <span className="file-name file-name-sub" title={file.name}>
                {file.name}
              </span>
              {file.year != null && (
                <span className="sp-file-year-badge">{file.year}</span>
              )}
            </div>
          </>
        ) : (
          <>
            <span className="file-name" title={file.name}>{file.name}</span>
            <div className="file-sub-row">
              {file.year != null && (
                <span className="sp-file-year-badge">{file.year}</span>
              )}
              {showCourse && file.courseCode !== "" && (
                <span className="file-course">{file.courseCode}</span>
              )}
            </div>
          </>
        )}
      </div>

      <div className="sp-file-actions">
        <button
          type="button"
          className={`sp-file-like-btn${liked ? " liked" : ""}`}
          onClick={handleToggleLike}
          onPointerUp={(e) => e.currentTarget.blur()}
          aria-label={liked ? "Liked" : "Like"}
          title={liked ? "Liked" : "Like"}
        >
          <svg
            className="sp-like-icon"
            width={13}
            height={13}
            viewBox="0 0 24 24"
            fill={liked ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={liked ? 2.3 : 1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
          {likesCount > 0 && <span className="sp-like-count">{likesCount}</span>}
        </button>

        <button type="button" className={`sp-file-bookmark-btn${isBookmarked ? " bookmarked" : ""}`}
          aria-label={isBookmarked ? "Remove bookmark" : "Bookmark"} title={isBookmarked ? "Remove bookmark" : "Bookmark"}
          aria-pressed={isBookmarked} disabled={!bookmarkReady || bookmarkBusy}
          onClick={event => {event.stopPropagation(); void toggleBookmarkAction();}}
          onPointerUp={(e) => e.currentTarget.blur()}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
        </button>

        <div className="sp-popup-anchor">
          <button
            className={`sp-dots-btn${menuOpen ? " active" : ""}`}
            aria-label="More options"
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            onPointerUp={(e) => e.currentTarget.blur()}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
          </button>
          {menuOpen && (
            <SPopupMenu onClose={() => setMenuOpen(false)}>
              <button
                className="sp-popup-item"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  uiHost.openSaveToProject(file);
                }}
              >
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  <line x1="12" y1="11" x2="12" y2="17" />
                  <line x1="9" y1="14" x2="15" y2="14" />
                </svg>
                <span>Save to Project</span>
              </button>
              {onRemoveFromProject != null && (
                <button
                  className="sp-popup-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                    onRemoveFromProject(file);
                  }}
                >
                  <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  <span>Remove from project</span>
                </button>
              )}
              <button
                className="sp-popup-item"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  void download();
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></svg>
                <span>Download</span>
              </button>
              <button
                className="sp-popup-item red"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  uiHost.openReportSheet(file);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></svg>
                <span>Report</span>
              </button>
            </SPopupMenu>
          )}
        </div>
      </div>
    </div>
  );
}

function fileNameOf(file: SPFile): string {
  return file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;
}

/// PopupMenuButton equivalent: closes on outside click / Escape, and moves with anchor on scroll.
function SPopupMenu({
  children,
  onClose,
  anchorRef,
}: {
  children: React.ReactNode;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}) {
  const markerRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Position relative to the anchor, dynamically updating when the page or any parent container scrolls
  useLayoutEffect(() => {
    const updatePosition = () => {
      const menu = menuRef.current;
      if (menu == null) return;
      const anchor = anchorRef?.current || (markerRef.current?.parentElement as HTMLElement | null);
      if (anchor == null) return;

      const a = anchor.getBoundingClientRect();
      // If anchor scrolled off-screen, automatically dismiss menu (except in tests where coords are 0)
      if ((a.bottom < 0 || a.top > window.innerHeight) && (a.top !== 0 || a.bottom !== 0)) {
        onClose();
        return;
      }

      const mW = menu.offsetWidth || 200;
      const mH = menu.offsetHeight || 160;

      let left = a.right - mW; // right-aligned to the dots
      left = Math.max(8, Math.min(left, window.innerWidth - mW - 8));

      // Move with the anchor on scroll
      let top = a.bottom + 2;
      // If menu would overflow the bottom of the viewport, flip above anchor if room exists
      if (top + mH > window.innerHeight - 8 && a.top - mH - 2 >= 8) {
        top = a.top - mH - 2;
      }
      top = Math.max(8, Math.min(top, window.innerHeight - mH - 8));

      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
    };

    updatePosition();

    window.addEventListener("scroll", updatePosition, { capture: true, passive: true });
    window.addEventListener("resize", updatePosition, { passive: true });

    return () => {
      window.removeEventListener("scroll", updatePosition, { capture: true });
      window.removeEventListener("resize", updatePosition);
    };
  }, [anchorRef, onClose]);

  useEffect(() => {
    const onDown = (e: MouseEvent | TouchEvent) => {
      const menu = menuRef.current;
      if (!menu) return;
      const anchor = anchorRef?.current || (markerRef.current?.parentElement as HTMLElement | null);
      const target = e.target as Node;
      if (anchor && anchor.contains(target)) {
        return;
      }
      if (!menu.contains(target)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();

    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchorRef, onClose]);

  return (
    <>
      <span ref={markerRef} style={{ display: "none" }} aria-hidden="true" />
      {createPortal(
        <div
          className="sp-popup-menu"
          ref={menuRef}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

export { SPopupMenu };
