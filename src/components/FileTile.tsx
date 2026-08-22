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
  showCourse = false,
}: {
  file: SPFile;
  isBookmarked: boolean;
  /** Shows the course code under the name (lists that mix courses). */
  showCourse?: boolean;
}) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const downloadSnack = useDownloadSnackbar();
  const uiHost = useUIHost();
  const [menuOpen, setMenuOpen] = useState(false);

  // The tap on the tile itself — mirrors InkWell.onTap in FileTileView for
  // the web platform: claim a tab synchronously, then resolve a signed URL.
  async function openFile() {
    if (!getIsDownloading()) {
      try {
        const opened = await localFileStore.open({
          fileName: fileNameOf(file),
          resolveRemoteUrl: async () => {
            const signedUrl = await remoteDataSource.fetchFile(file.id);
            if (signedUrl != null && signedUrl.trim() !== "") {
              file.s3Url = signedUrl;
            }
            return signedUrl;
          },
        });
        if (opened) {
          await store.setRecent(file);
        }
      } catch {
        /* (false, false): nothing to do */
      }
    } else {
      snackbar("A file is already downloading");
    }
  }

  async function download() {
    const result = await store.downloadWithProgress(file, (p) => {
      downloadSnack.show(`Downloading ${file.name}`, p);
    });
    downloadSnack.hide();
    if (result.ok) {
      snackbar(`Downloaded ${file.name} successfully`);
      await store.setRecent(file);
      void store.getDownloads(); // refreshDownloads()
    } else {
      snackbar(`Download failed: ${result.message}`);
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
      snackbar(
        `${isBookmarked ? "Failed to remove bookmark" : "Failed to bookmark"}: ${result.message}`,
      );
    }
  }

  return (
    <div className="sp-file-tile" onClick={() => void openFile()}>
      <FileIcons fileType={file.type} />
      <span className="file-meta">
        <span className="file-name">{file.name}</span>
        {showCourse && file.courseCode !== "" && (
          <span className="file-course">{file.courseCode}</span>
        )}
      </span>
      <span className="spacer" />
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
