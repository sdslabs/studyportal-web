/// Ports of file_tile.dart / file_tile_view.dart / more_vertical_dots.dart /
/// sp_pop_up_menu_item.dart.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
}: {
  file: SPFile;
  isBookmarked: boolean;
  bookmarkReady?: boolean;
  /** Shows the course code under the name (lists that mix courses). */
  showCourse?: boolean;
  /** Shows the course code on top in bold, and filename underneath (Recent style). */
  courseOnTop?: boolean;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const downloadSnack = useDownloadSnackbar();
  const uiHost = useUIHost();
  const [menuOpen, setMenuOpen] = useState(false);
  const opening = useRef<AbortController | null>(null);
  useEffect(() => () => opening.current?.abort(), []);

  // The tap on the tile itself — mirrors InkWell.onTap in FileTileView for
  // the web platform: claim a tab synchronously, then resolve a signed URL.
  async function openFile() {
    if (!getIsDownloading()) {
      opening.current?.abort();
      const controller = new AbortController();
      opening.current = controller;
      try {
        const opened = await localFileStore.open({
          fileName: fileNameOf(file),
          signal: controller.signal,
          resolveRemoteUrl: async signal => {
            const signedUrl = await remoteDataSource.fetchFile(file.id, signal);
            if (signedUrl != null && signedUrl.trim() !== "") {
              file.s3Url = signedUrl;
            }
            return signedUrl;
          },
        });
        if (opened) {
          await store.setRecent(file);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("NoSuchKey") || msg.includes("not found on storage server") || msg.includes("not exist on storage server") || msg.includes("not found in storage")) {
          snackbar(`File unavailable: "${file.name}" was not found on storage server. You can report this file.`);
        } else {
          const cleanMsg = msg.replace(/^Error:\s*/i, "").trim();
          snackbar(cleanMsg || "Unable to open file. Please try again.");
        }
      }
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
    const result = await store.toggleBookmark(file.id, !isBookmarked);
    if (result.ok) {
      snackbar(
        isBookmarked
          ? "Bookmark removed successfully"
          : "Bookmark added successfully",
      );
    } else {
      const msg =
        result.message.includes("Too many requests") || result.message.includes("429")
          ? "Too many requests. Please wait a moment and try again."
          : `${isBookmarked ? "Failed to remove bookmark" : "Failed to bookmark"}: ${result.message.replace(/^Error:\s*/, "")}`;
      snackbar(msg);
    }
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
      <div className="sp-popup-anchor">
        <button
          className="sp-dots-btn"
          aria-label="More options"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
        >
          <img src="/svgs/more_vertical_dots_black.svg" alt="" width={16} height={16} />
        </button>
        {menuOpen && (
          <SPopupMenu onClose={() => setMenuOpen(false)}>
            <button
              className="sp-popup-item"
              disabled={!bookmarkReady}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                void toggleBookmarkAction();
              }}
            >
              <img
                src={isBookmarked ? "/svgs/bookmark_filled.svg" : "/svgs/bookmark.svg"}
                alt=""
              />
              <span>{isBookmarked ? "Remove" : "Bookmark"}</span>
            </button>
            <button
              className="sp-popup-item"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                void download();
              }}
            >
              <img src="/svgs/download_icon.svg" alt="" />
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
              <img src="/svgs/report_icon.svg" alt="" />
              <span>Report</span>
            </button>
          </SPopupMenu>
        )}
      </div>
    </div>
  );
}

function fileNameOf(file: SPFile): string {
  return file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;
}

/// PopupMenuButton equivalent: closes on outside click / Escape / scroll.
function SPopupMenu({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Position below the anchor, clamped inside the viewport
  // (PopupMenuButton positions itself relative to its button).
  useLayoutEffect(() => {
    const menu = ref.current;
    if (menu == null) return;
    const anchor = menu.parentElement as HTMLElement;
    const a = anchor.getBoundingClientRect();
    const mW = menu.offsetWidth;
    let left = a.right - mW; // right-aligned to the dots, like the original
    left = Math.max(8, Math.min(left, window.innerWidth - mW - 8));
    const top = Math.min(a.bottom + 2, window.innerHeight - menu.offsetHeight - 8);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }, []);

  return (
    <div className="sp-popup-menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

export { SPopupMenu };
