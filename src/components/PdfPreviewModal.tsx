import { trackEvent } from "../services/analytics";
import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import "pdfjs-dist/web/pdf_viewer.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
import type { SPFile } from "../types";
import { offlineStorage } from "../services/offlineStorage";
import { fileHistory } from "../services/fileHistory";
import { authDataSource } from "../auth/authDataSource";
import { remoteDataSource } from "../api/remoteDataSource";
import { useStore } from "../store/store";
import { useSPSnackbar } from "../services/snackbar";
import { useUIHost } from "./uiHost";
import { ErrorOutlineIcon } from "./icons";

function triggerDownload(blob: Blob, fileName: string) {
  try {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = fileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Allow the browser download manager ample time to finish reading the blob
    setTimeout(() => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
    }, 60000);
  } catch (e) {
    throw e;
  }
}

// Configure worker safely.
// Note: We deliberately use /pdf.worker.min.js with the standard .js extension
// rather than referencing .mjs files directly. Production static file hosts (e.g., Nginx)
// frequently lack .mjs in their mime.types and serve .mjs with "application/octet-stream",
// causing browsers to block module worker instantiation due to strict MIME type enforcement.
if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  try {
    const base = import.meta.env?.BASE_URL || "/";
    const normalizedBase = base.endsWith("/") ? base : `${base}/`;
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${normalizedBase}pdf.worker.min.js`;
  } catch {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
  }
}

interface PdfPreviewModalProps {
  active?: boolean;
  file: SPFile;
  onClose: () => void;
}

/**
 * Individual page view component.
 * Lazily renders onto an HTML5 canvas as the user scrolls it into view.
 * Computes dynamic fit-to-width scaling so high-DPI scans, vector PDFs,
 * and textbooks cleanly fit within the preview viewport without clipping.
 */
function PdfPageView({
  pdfDoc,
  pageNumber,
  scale,
  rotation,
  defaultDimensions,
  viewportRef,
  containerWidth,
  fillWidth,
  onRendered,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  rotation: number;
  defaultDimensions: { width: number; height: number } | null;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  containerWidth: number;
  fillWidth: boolean;
  onRendered?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<any>(null);
  const textLayerTaskRef = useRef<any>(null);

  const [inView, setInView] = useState(pageNumber <= 2);
  const [isRendered, setIsRendered] = useState(false);
  const [pageNaturalDims, setPageNaturalDims] = useState<{ width: number; height: number } | null>(null);
  const [renderedDims, setRenderedDims] = useState<{ width: number; height: number } | null>(null);

  // IntersectionObserver to render pages as they approach the viewport
  useEffect(() => {
    if (!containerRef.current || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
          }
        }
      },
      {
        root: viewportRef.current,
        rootMargin: "600px 0px 600px 0px", // Pre-render 600px ahead of scroll
        threshold: 0,
      }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pageNumber, viewportRef]);

  // Dimensions & dynamic fit-to-width calculation
  const isSideways = rotation === 90 || rotation === 270;
  const unscaledW = pageNaturalDims
    ? pageNaturalDims.width
    : (isSideways ? (defaultDimensions?.height || 842) : (defaultDimensions?.width || 595));
  const unscaledH = pageNaturalDims
    ? pageNaturalDims.height
    : (isSideways ? (defaultDimensions?.width || 595) : (defaultDimensions?.height || 842));

  // Available width inside modal: 12px margins on mobile for edge-to-edge reading, 48px on desktop
  const isMobile = (containerWidth || 860) <= 768;
  const horizontalPadding = isMobile ? 12 : 48;
  const availableWidth = Math.max(260, (containerWidth || 860) - horizontalPadding);
  // Target width for 100% fit-to-width: caps at availableWidth, with a standard reading max of 920px
  const targetFitWidth = fillWidth ? availableWidth : Math.min(availableWidth, 920);
  const baseFitScale = targetFitWidth / (unscaledW || 595);
  const effectiveScale = baseFitScale * scale;

  const widthPx = Math.floor(unscaledW * effectiveScale);
  const heightPx = Math.floor(unscaledH * effectiveScale);

  // Render page when inView, scale, rotation, or containerWidth changes
  useEffect(() => {
    if (!inView || !pdfDoc || !canvasRef.current) return;
    let active = true;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {}
      renderTaskRef.current = null;
    }
    if (textLayerTaskRef.current) {
      try {
        textLayerTaskRef.current.cancel();
      } catch {}
      textLayerTaskRef.current = null;
    }

    const textContainer = textLayerRef.current;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        textContainer?.classList.add("selecting");
      }
    };
    const handlePointerUp = () => {
      textContainer?.classList.remove("selecting");
    };
    textContainer?.addEventListener("pointerdown", handlePointerDown as any);
    document.addEventListener("pointerup", handlePointerUp);

    async function renderPage() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (!active || !canvasRef.current) return;

        // Obtain natural unscaled viewport taking current rotation into account
        const unscaledVp = page.getViewport({ scale: 1.0, rotation });
        setPageNaturalDims((prev) => {
          if (prev && prev.width === unscaledVp.width && prev.height === unscaledVp.height) {
            return prev;
          }
          return { width: unscaledVp.width, height: unscaledVp.height };
        });

        // Compute exact fit-to-width scale for this page
        const isMobileView = (containerWidth || 860) <= 768;
        const pageAvailableWidth = Math.max(260, (containerWidth || 860) - (isMobileView ? 12 : 48));
        const pageTargetFitWidth = fillWidth ? pageAvailableWidth : Math.min(pageAvailableWidth, 920);
        const pageFitScale = pageTargetFitWidth / (unscaledVp.width || 595);
        const pageEffectiveScale = pageFitScale * scale;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({ scale: pageEffectiveScale, rotation });

        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");

        const renderedW = Math.floor(viewport.width);
        const renderedH = Math.floor(viewport.height);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${renderedW}px`;
        canvas.style.height = `${renderedH}px`;

        if (containerRef.current) {
          containerRef.current.style.setProperty("--scale-factor", `${viewport.scale}`);
          containerRef.current.style.setProperty("--total-scale-factor", `${viewport.scale}`);
          containerRef.current.style.setProperty("--user-unit", `${viewport.userUnit || 1}`);
          containerRef.current.style.setProperty("--scale-round-x", "1px");
          containerRef.current.style.setProperty("--scale-round-y", "1px");
        }

        if (context) {
          context.setTransform(dpr, 0, 0, dpr, 0, 0);

          const task = page.render({
            canvas,
            canvasContext: context,
            viewport,
          });
          renderTaskRef.current = task;
          await task.promise;
        }
        if (active) {
          if (pageNumber === 1) onRendered?.();
          setIsRendered(true);
          setRenderedDims({ width: renderedW, height: renderedH });
        }

        // Render selectable text layer if text is detected (without OCR)
        if (textContainer) {
          textContainer.innerHTML = "";
          try {
            const textContent = await page.getTextContent({
              includeMarkedContent: true,
              disableNormalization: true,
            });
            const hasDetectableText = Boolean(
              textContent?.items &&
              textContent.items.some(
                (item: any) => typeof item.str === "string" && item.str.trim().length > 0
              )
            );

            if (active && textContainer && hasDetectableText) {
              textContainer.style.setProperty("--total-scale-factor", `${viewport.scale}`);
              textContainer.style.setProperty("--scale-factor", `${viewport.scale}`);
              textContainer.style.setProperty("--user-unit", `${viewport.userUnit || 1}`);
              textContainer.style.setProperty("--scale-round-x", "1px");
              textContainer.style.setProperty("--scale-round-y", "1px");
              textContainer.style.pointerEvents = "auto";

              if (typeof pdfjsLib.TextLayer === "function") {
                const textLayer = new pdfjsLib.TextLayer({
                  textContentSource: textContent,
                  container: textContainer,
                  viewport,
                });
                textLayerTaskRef.current = textLayer;
                await textLayer.render();

                if (active && textContainer) {
                  const endOfContent = document.createElement("div");
                  endOfContent.className = "endOfContent";
                  textContainer.append(endOfContent);
                }
              }
            } else if (textContainer) {
              textContainer.style.pointerEvents = "none";
            }
          } catch (textErr: any) {
            if (textErr?.name !== "RenderingCancelledException" && textErr?.name !== "AbortException") {
              console.debug(`Page ${pageNumber} text layer skipped:`, textErr);
            }
          }
        }
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException" && err?.name !== "AbortException") {
          console.error(`Page ${pageNumber} render error:`, err);
        }
      }
    }

    void renderPage();

    return () => {
      active = false;
      textContainer?.removeEventListener("pointerdown", handlePointerDown as any);
      document.removeEventListener("pointerup", handlePointerUp);
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      if (textLayerTaskRef.current) {
        try {
          textLayerTaskRef.current.cancel();
        } catch {}
        textLayerTaskRef.current = null;
      }
    };
  }, [inView, pdfDoc, pageNumber, scale, rotation, containerWidth, fillWidth, onRendered]);

  return (
    <div
      ref={containerRef}
      id={`pdf-page-${pageNumber}`}
      className={`sp-pdf-page-wrapper ${isRendered ? "rendered" : "loading"}`}
      style={{
        width: renderedDims ? renderedDims.width : widthPx,
        height: renderedDims ? renderedDims.height : heightPx,
      }}
      data-page-number={pageNumber}
    >
      <div className="sp-pdf-page-badge">Page {pageNumber}</div>
      {!isRendered && (
        <div className="sp-pdf-page-skeleton">
          <div className="sp-pdf-page-skeleton-spinner" />
          <span>Loading page {pageNumber}...</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className={`sp-pdf-canvas ${isRendered ? "visible" : "hidden"}`}
      />
      <div
        ref={textLayerRef}
        className="textLayer"
      />
    </div>
  );
}

export function PdfPreviewModal({ file, onClose, active = true }: PdfPreviewModalProps) {
  const store = useStore();
  const snackbar = useSPSnackbar();
  const uiHost = useUIHost();

  const [expanded, setExpanded] = useState(() => typeof window !== "undefined" && window.innerWidth <= 768);
  const ownsFullscreen = useRef(false);
  const toggleFullscreen = useCallback(async () => {
    if (expanded) {
      setExpanded(false);
      const shouldExit = ownsFullscreen.current && document.fullscreenElement;
      ownsFullscreen.current = false;
      if (shouldExit) {
        try { await document.exitFullscreen?.(); } catch { /* Viewport layout still restores. */ }
      }
      return;
    }

    setExpanded(true);
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      // Fullscreen the document so sibling dialogs remain available above the PDF.
      ownsFullscreen.current = true;
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        ownsFullscreen.current = false;
        // Keep the viewport-sized layout when native fullscreen is unavailable.
      }
    }
  }, [expanded]);

  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement && ownsFullscreen.current) {
        ownsFullscreen.current = false;
        setExpanded(false);
      }
    };
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (ownsFullscreen.current && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [fitWidth, setFitWidth] = useState(false);
  const [rotation, setRotation] = useState(0);

  const [topBarHovered, setTopBarHovered] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const handleDialogMouseMove = (e: React.MouseEvent) => {
    if (!expanded) return;
    if (e.clientY <= 96) {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      setTopBarHovered(true);
    } else if (e.clientY > 110) {
      if (!hoverTimeoutRef.current) {
        hoverTimeoutRef.current = setTimeout(() => {
          setTopBarHovered(false);
          hoverTimeoutRef.current = null;
        }, 200);
      }
    }
  };

  const handleDialogMouseLeave = () => {
    if (!expanded) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setTopBarHovered(false);
  };

  const handleViewportClick = () => {
    if (expanded) {
      setTopBarHovered((prev) => !prev);
    }
  };
  const [loading, setLoading] = useState(true);
  const [loadingMsg, setLoadingMsg] = useState("Loading document...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [defaultPageDimensions, setDefaultPageDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [containerWidth, setContainerWidth] = useState<number>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth <= 768
        ? window.innerWidth
        : Math.min(1080, Math.max(320, Math.floor(window.innerWidth * 0.92)));
    }
    return 860;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      const w = window.innerWidth <= 768
        ? window.innerWidth
        : Math.min(1080, Math.max(320, Math.floor(window.innerWidth * 0.92)));
      setContainerWidth(w);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const viewedFile = useRef<string | null>(null);
  const handlePageRendered = useCallback(() => {
    if (viewedFile.current === file.id) return;
    viewedFile.current = file.id;
    trackEvent("document_viewed", { file_id: file.id, course_code: file.courseCode, file_type: file.type });
  }, [file.id, file.courseCode, file.type]);
  const [inModalToast, setInModalToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [isSavingAs, setIsSavingAs] = useState(false);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setInModalToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setInModalToast(null);
    }, 3500);
  }, []);

  // Likes in modal
  const [modalLikesCount, setModalLikesCount] = useState(file.likesCount ?? 0);
  const [modalLiked, setModalLiked] = useState(file.likedByMe ?? false);
  const modalLikePending = useRef(false);

  useEffect(() => {
    setModalLikesCount(file.likesCount ?? 0);
    setModalLiked(file.likedByMe ?? false);
    void remoteDataSource
      .fetchLikeStatus(file.id)
      .then((status) => {
        setModalLikesCount(status.likesCount);
        setModalLiked(status.likedByMe);
      })
      .catch(() => {});
  }, [file.id, file.likesCount, file.likedByMe]);

  useEffect(() => {
    const handleLikeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ fileId: string; likesCount: number; likedByMe: boolean }>).detail;
      if (detail && detail.fileId === file.id) {
        setModalLikesCount(detail.likesCount);
        setModalLiked(detail.likedByMe);
      }
    };
    window.addEventListener("sp-file-like-changed", handleLikeChange);
    return () => window.removeEventListener("sp-file-like-changed", handleLikeChange);
  }, [file.id]);

  const handleToggleLikeModal = useCallback(async () => {
    if (modalLikePending.current) return;
    modalLikePending.current = true;

    const prevLiked = modalLiked;
    const prevCount = modalLikesCount;
    const nextLiked = !prevLiked;
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);

    setModalLiked(nextLiked);
    setModalLikesCount(nextCount);

    // Optimistically update file tiles throughout the app
    window.dispatchEvent(
      new CustomEvent("sp-file-like-changed", {
        detail: { fileId: file.id, likesCount: nextCount, likedByMe: nextLiked },
      }),
    );

    try {
      const res = await store.toggleLike(file.id);
      if (res.ok && res.likesCount != null && res.likedByMe != null) {
        setModalLikesCount(res.likesCount);
        setModalLiked(res.likedByMe);
      } else {
        setModalLiked(prevLiked);
        setModalLikesCount(prevCount);
        window.dispatchEvent(
          new CustomEvent("sp-file-like-changed", {
            detail: { fileId: file.id, likesCount: prevCount, likedByMe: prevLiked },
          }),
        );
        showToast(res.message || "Failed to update like", "error");
      }
    } catch {
      setModalLiked(prevLiked);
      setModalLikesCount(prevCount);
      window.dispatchEvent(
        new CustomEvent("sp-file-like-changed", {
          detail: { fileId: file.id, likesCount: prevCount, likedByMe: prevLiked },
        }),
      );
      showToast("Failed to update like", "error");
    } finally {
      modalLikePending.current = false;
    }
  }, [file.id, modalLiked, modalLikesCount, store, showToast]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const flowRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRef = useRef<{ scrollLeft: number; scrollTop: number } | null>(null);
  const [pinchZoomDisplay, setPinchZoomDisplay] = useState<number | null>(null);
  const pinchZoomTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scaleRef = useRef(scale);
  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  const [lockHorizontalScroll, setLockHorizontalScroll] = useState(false);
  const lockHorizontalScrollRef = useRef(false);
  const lockedScrollLeftRef = useRef<number>(0);

  useEffect(() => {
    lockHorizontalScrollRef.current = lockHorizontalScroll;
  }, [lockHorizontalScroll]);

  const toggleLockHorizontalScroll = useCallback(() => {
    setLockHorizontalScroll((prev) => {
      const next = !prev;
      lockHorizontalScrollRef.current = next;
      if (next && viewportRef.current) {
        lockedScrollLeftRef.current = viewportRef.current.scrollLeft;
      }
      return next;
    });
  }, []);

  const abortControllerRef = useRef<AbortController | null>(null);
  const cachedBytesRef = useRef<Uint8Array | null>(null);
  const isReadyRef = useRef(false);
  useEffect(() => {
    isReadyRef.current = !loading && !errorMsg && !!pdfDoc;
  }, [loading, errorMsg, pdfDoc]);

  useIsomorphicLayoutEffect(() => {
    if (pendingScrollRef.current && viewportRef.current) {
      if (lockHorizontalScrollRef.current) {
        viewportRef.current.scrollLeft = lockedScrollLeftRef.current;
      } else {
        viewportRef.current.scrollLeft = pendingScrollRef.current.scrollLeft;
      }
      viewportRef.current.scrollTop = pendingScrollRef.current.scrollTop;
      pendingScrollRef.current = null;
    }
  }, [scale]);

  // Dynamically track viewport container width to guarantee Fit to Width
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          if (w > 0) {
            setContainerWidth(Math.floor(w));
          }
        }
      });
      ro.observe(el);
    }

    window.addEventListener("resize", updateWidth);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  // Progressive streaming load
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    async function loadPdf() {
      setLoading(true);
      setErrorMsg(null);
      setLoadingMsg("Checking offline cache...");

      try {
        // 1. Check if file is already cached in IndexedDB
        const cached = await offlineStorage.get(file.id);
        if (cached && active) {
          setIsOfflineCached(true);
          cachedBytesRef.current = cached;
          setLoadingMsg("Loading from offline storage...");
          const doc = await pdfjsLib.getDocument({
            data: cached.slice(),
          }).promise;

          if (!active) return;
          try {
            const firstPage = await doc.getPage(1);
            const vp = firstPage.getViewport({ scale: 1, rotation: 0 });
            setDefaultPageDimensions({ width: vp.width, height: vp.height });
          } catch {
            setDefaultPageDimensions({ width: 595, height: 842 });
          }

          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setCurrentPage(1);
          setLoading(false);
          return;
        }

        // 2. Fetch signed URL from backend
        if (!active) return;
        setLoadingMsg("Requesting document from storage...");
        const signedUrl = await remoteDataSource.fetchFile(file.id, controller.signal);
        if (!signedUrl || signedUrl.trim() === "") {
          throw new Error("Unable to obtain download URL for this file.");
        }

        if (!active) return;

        let doc: pdfjsLib.PDFDocumentProxy | null = null;

        // 3. Progressive URL loading: stream pages immediately without waiting for full book download
        try {
          setLoadingMsg("Streaming document...");
          const loadingTask = pdfjsLib.getDocument({
            url: signedUrl,
            withCredentials: false,
          });

          loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
            if (total > 0 && active) {
              const pct = Math.round((loaded / total) * 100);
              setLoadingMsg(`Streaming document... (${pct}%)`);
            }
          };

          doc = await loadingTask.promise;
          if (!active) return;
        } catch (urlErr) {
          // Fallback to direct buffer fetch if URL load cannot be parsed directly (e.g. mock test env)
          if (!active) return;
          setLoadingMsg("Downloading file stream...");
          const res = await fetch(signedUrl, { signal: controller.signal });
          if (!res.ok) {
            throw new Error(`Failed to load PDF (${res.status} ${res.statusText})`);
          }

          const buffer = await res.arrayBuffer();
          if (!active) return;

          const uint8 = new Uint8Array(buffer);
          cachedBytesRef.current = uint8;

          setLoadingMsg("Rendering PDF...");
          doc = await pdfjsLib.getDocument({
            data: uint8.slice(),
          }).promise;
          if (!active) return;
        }

        // Fetch page 1 dimensions for placeholders
        try {
          const firstPage = await doc.getPage(1);
          const vp = firstPage.getViewport({ scale: 1, rotation: 0 });
          setDefaultPageDimensions({ width: vp.width, height: vp.height });
        } catch {
          setDefaultPageDimensions({ width: 595, height: 842 });
        }

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setLoading(false);

        // In the background, asynchronously cache the complete bytes into offlineStorage
        doc.getData().then(async (bytes) => {
          cachedBytesRef.current = bytes;
          await offlineStorage.save(file.id, bytes, {
            name: file.name,
            courseCode: file.courseCode,
          });
          if (active) setIsOfflineCached(true);
        }).catch(() => {
          // background cache is non-blocking
        });

      } catch (err: unknown) {
        if (!active || controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        setLoading(false);
        setErrorMsg(msg);
      }
    }

    void loadPdf();

    return () => {
      active = false;
      controller.abort();
    };
  }, [file.id]);

  // Smooth scroll to target page
  const scrollToPage = useCallback((pageNum: number) => {
    const clamped = Math.max(1, Math.min(numPages || 1, pageNum));
    setCurrentPage(clamped);
    const targetEl = document.getElementById(`pdf-page-${clamped}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [numPages]);

  // Viewport scroll listener: tracks current visible page in toolbar
  const handleViewportScroll = useCallback(() => {
    if (!viewportRef.current) return;
    const viewport = viewportRef.current;
    if (lockHorizontalScrollRef.current && viewport.scrollLeft !== lockedScrollLeftRef.current) {
      viewport.scrollLeft = lockedScrollLeftRef.current;
    }
    if (numPages <= 1) return;
    const scrollTop = viewport.scrollTop;
    const pageWrappers = viewport.querySelectorAll<HTMLElement>(".sp-pdf-page-wrapper");

    let current = 1;
    const targetOffset = scrollTop + viewport.clientHeight * 0.35;
    for (let i = 0; i < pageWrappers.length; i++) {
      const wrapper = pageWrappers[i];
      if (wrapper.offsetTop <= targetOffset) {
        current = i + 1;
      } else {
        break;
      }
    }
    if (current !== currentPage) {
      setCurrentPage(current);
    }
  }, [numPages, currentPage]);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!active) return;
      if (e.key !== "Escape" && e.target instanceof HTMLElement &&
          e.target.matches("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "Escape" && expanded && (typeof window === "undefined" || window.innerWidth > 768)) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        scrollToPage(currentPage - 1);
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        scrollToPage(currentPage + 1);
      } else if (e.key === "+" || (e.ctrlKey && e.key === "=")) {
        e.preventDefault();
        setScale((s) => Math.min(3.0, Number((s + 0.15).toFixed(2))));
      } else if (e.key === "-" || (e.ctrlKey && e.key === "-")) {
        e.preventDefault();
        setScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))));
      } else if (e.ctrlKey && e.key === "0") {
        e.preventDefault();
        setScale(1.0);
      } else if (e.key === "h" || e.key === "H") {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          toggleLockHorizontalScroll();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, currentPage, scrollToPage, active, expanded, toggleFullscreen, toggleLockHorizontalScroll]);

  // Clean clipboard copy handler: copies normalized plain-text without fragmented HTML spans
  // This prevents rich-text editors (like Gemini Web UI, Google Docs, Notion) from parsing
  // fragmented absolute-positioned PDF.js spans and mangling math/text formatting on paste.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    function handleCopy(e: ClipboardEvent) {
      const selection = document.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;

      const anchorNode = selection.anchorNode;
      if (!anchorNode || !viewport?.contains(anchorNode)) return;

      const rawText = selection.toString();
      if (!rawText) return;

      const cleanedText = typeof (pdfjsLib as any).normalizeUnicode === "function"
        ? (pdfjsLib as any).normalizeUnicode(rawText.replace(/\0/g, ""))
        : rawText.replace(/\0/g, "");

      e.clipboardData?.setData("text/plain", cleanedText);
      e.preventDefault();
    }

    viewport.addEventListener("copy", handleCopy);
    return () => viewport.removeEventListener("copy", handleCopy);
  }, []);

  // Touch pinch-to-zoom, double-tap zoom, and trackpad pinch gesture handling
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    let isPinching = false;
    let initialDistance = 0;
    let initialScale = scaleRef.current;
    let currentTargetScale = scaleRef.current;
    let initialMidDocX = 0;
    let initialMidDocY = 0;
    let initialMidClientX = 0;
    let initialMidClientY = 0;
    let lastTap = { time: 0, x: 0, y: 0 };

    const getDistance = (t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }) => {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!isReadyRef.current) return;

      if (e.touches.length === 2) {
        isPinching = true;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        initialDistance = getDistance(t1, t2);
        initialScale = scaleRef.current;
        currentTargetScale = scaleRef.current;

        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        initialMidClientX = midX;
        initialMidClientY = midY;

        const rect = viewport.getBoundingClientRect();
        const focalViewportX = midX - rect.left;
        const focalViewportY = midY - rect.top;

        initialMidDocX = viewport.scrollLeft + focalViewportX;
        initialMidDocY = viewport.scrollTop + focalViewportY;

        if (flowRef.current) {
          flowRef.current.style.willChange = "transform";
          flowRef.current.style.transformOrigin = `${initialMidDocX}px ${initialMidDocY}px`;
        }

        if (pinchZoomTimeoutRef.current) clearTimeout(pinchZoomTimeoutRef.current);
        setPinchZoomDisplay(Math.round(scaleRef.current * 100));

        e.preventDefault();
      } else if (e.touches.length === 1 && !isPinching) {
        // If touching selectable text, bypass custom gesture handling completely so native mobile selection, loupe & handles work
        const target = e.target as HTMLElement | null;
        if (target && (target.closest(".textLayer") || target.closest(".markedContent"))) {
          return;
        }

        const now = Date.now();
        const t = e.touches[0];
        const timeDiff = now - lastTap.time;
        const distDiff = Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y);

        if (timeDiff < 300 && distDiff < 25) {
          e.preventDefault();
          const currentScale = scaleRef.current;
          const rect = viewport.getBoundingClientRect();
          const focalViewportX = t.clientX - rect.left;
          const focalViewportY = t.clientY - rect.top;
          const focalDocX = viewport.scrollLeft + focalViewportX;
          const focalDocY = viewport.scrollTop + focalViewportY;

          if (currentScale > 1.25) {
            const nextScale = 1.0;
            const targetDocY = focalDocY * (nextScale / currentScale);
            pendingScrollRef.current = {
              scrollLeft: 0,
              scrollTop: Math.max(0, Math.round(targetDocY - focalViewportY)),
            };
            setScale(nextScale);
            setFitWidth(true);
            setPinchZoomDisplay(100);
          } else {
            const nextScale = 1.8;
            const targetDocX = focalDocX * (nextScale / currentScale);
            const targetDocY = focalDocY * (nextScale / currentScale);
            pendingScrollRef.current = {
              scrollLeft: Math.max(0, Math.round(targetDocX - focalViewportX)),
              scrollTop: Math.max(0, Math.round(targetDocY - focalViewportY)),
            };
            setScale(nextScale);
            setFitWidth(false);
            setPinchZoomDisplay(180);
          }

          if (pinchZoomTimeoutRef.current) clearTimeout(pinchZoomTimeoutRef.current);
          pinchZoomTimeoutRef.current = setTimeout(() => {
            setPinchZoomDisplay(null);
          }, 700);

          lastTap = { time: 0, x: 0, y: 0 };
        } else {
          lastTap = { time: now, x: t.clientX, y: t.clientY };
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && isPinching) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentDist = getDistance(t1, t2);
        if (initialDistance <= 5) return;

        const factor = currentDist / initialDistance;
        const nextScale = Math.min(3.0, Math.max(0.4, Number((initialScale * factor).toFixed(2))));
        currentTargetScale = nextScale;

        const curMidX = (t1.clientX + t2.clientX) / 2;
        const curMidY = (t1.clientY + t2.clientY) / 2;
        const deltaX = curMidX - initialMidClientX;
        const deltaY = curMidY - initialMidClientY;

        const visualFactor = nextScale / initialScale;

        if (flowRef.current) {
          flowRef.current.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(${visualFactor})`;
        }

        setPinchZoomDisplay(Math.round(nextScale * 100));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (isPinching && e.touches.length < 2) {
        isPinching = false;

        if (flowRef.current) {
          flowRef.current.style.transform = "";
          flowRef.current.style.transformOrigin = "";
          flowRef.current.style.willChange = "";
        }

        const finalScale = currentTargetScale;
        if (Math.abs(finalScale - initialScale) > 0.02) {
          const rect = viewport.getBoundingClientRect();
          const touch = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : null;
          const lastMidX = touch ? touch.clientX : initialMidClientX;
          const lastMidY = touch ? touch.clientY : initialMidClientY;
          const focalViewportX = Math.max(0, lastMidX - rect.left);
          const focalViewportY = Math.max(0, lastMidY - rect.top);

          const targetDocX = initialMidDocX * (finalScale / initialScale);
          const targetDocY = initialMidDocY * (finalScale / initialScale);

          const nextScrollLeft = Math.max(0, Math.round(targetDocX - focalViewportX));
          const nextScrollTop = Math.max(0, Math.round(targetDocY - focalViewportY));

          pendingScrollRef.current = {
            scrollLeft: nextScrollLeft,
            scrollTop: nextScrollTop,
          };

          setScale(finalScale);
          setFitWidth(false);
        }

        if (pinchZoomTimeoutRef.current) clearTimeout(pinchZoomTimeoutRef.current);
        pinchZoomTimeoutRef.current = setTimeout(() => {
          setPinchZoomDisplay(null);
        }, 700);
      }
    };

    // Trackpad two-finger pinch zoom (wheel with ctrlKey)
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (!isReadyRef.current) return;

      const currentScale = scaleRef.current;
      const rect = viewport.getBoundingClientRect();
      const focalViewportX = e.clientX - rect.left;
      const focalViewportY = e.clientY - rect.top;
      const focalDocX = viewport.scrollLeft + focalViewportX;
      const focalDocY = viewport.scrollTop + focalViewportY;

      const zoomFactor = Math.exp(-e.deltaY * 0.01);
      const targetScale = Math.min(3.0, Math.max(0.4, Number((currentScale * zoomFactor).toFixed(2))));
      if (targetScale === currentScale) return;

      const nextDocX = focalDocX * (targetScale / currentScale);
      const nextDocY = focalDocY * (targetScale / currentScale);
      const nextScrollLeft = Math.max(0, Math.round(nextDocX - focalViewportX));
      const nextScrollTop = Math.max(0, Math.round(nextDocY - focalViewportY));

      pendingScrollRef.current = { scrollLeft: nextScrollLeft, scrollTop: nextScrollTop };
      setScale(targetScale);
      setFitWidth(false);

      setPinchZoomDisplay(Math.round(targetScale * 100));
      if (pinchZoomTimeoutRef.current) clearTimeout(pinchZoomTimeoutRef.current);
      pinchZoomTimeoutRef.current = setTimeout(() => {
        setPinchZoomDisplay(null);
      }, 700);
    };

    // Block Safari full page pinch zoom override
    const onSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    viewport.addEventListener("touchstart", onTouchStart, { passive: false });
    viewport.addEventListener("touchmove", onTouchMove, { passive: false });
    viewport.addEventListener("touchend", onTouchEnd, { passive: false });
    viewport.addEventListener("touchcancel", onTouchEnd, { passive: false });
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("gesturestart", onSafariGesture);
    viewport.addEventListener("gesturechange", onSafariGesture);
    viewport.addEventListener("gestureend", onSafariGesture);

    return () => {
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("touchmove", onTouchMove);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("gesturestart", onSafariGesture);
      viewport.removeEventListener("gesturechange", onSafariGesture);
      viewport.removeEventListener("gestureend", onSafariGesture);
      if (pinchZoomTimeoutRef.current) clearTimeout(pinchZoomTimeoutRef.current);
    };
  }, []);

  // 1-Click Tracked download: saves to IndexedDB cache, tracks history, and triggers download
  const handleDownload = useCallback(async () => {
    if (downloadProgress != null) return;
    trackEvent("download_clicked", { file_id: file.id, course_code: file.courseCode, file_type: file.type, source: "viewer" });
    const fileName = file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;

    try {
      setDownloadProgress(20);

      let bytes = cachedBytesRef.current;
      if ((!bytes || bytes.byteLength === 0) && pdfDoc) {
        try {
          bytes = await pdfDoc.getData();
          cachedBytesRef.current = bytes;
        } catch {}
      }
      if (!bytes || bytes.byteLength === 0) {
        setDownloadProgress(40);
        const signedUrl = await remoteDataSource.fetchFile(file.id);
        const res = await fetch(signedUrl);
        const buffer = await res.arrayBuffer();
        bytes = new Uint8Array(buffer);
        cachedBytesRef.current = bytes;
      }

      setDownloadProgress(80);
      const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
      triggerDownload(blob, fileName);

      setDownloadProgress(90);
      await offlineStorage.save(file.id, bytes, {
        name: file.name,
        courseCode: file.courseCode,
      });

      try {
        const u = await authDataSource.getCurrentUser().catch(() => null);
        if (u?.id) {
          await fileHistory.add(u.id, "downloads", file);
        }
        await store.setRecent(file);
        void store.getDownloads();
      } catch {}

      setIsOfflineCached(true);
      showToast(`Downloaded ${file.name} successfully!`, "success");
    } catch (e) {
      showToast("Download failed. Please try again.", "error");
    } finally {
      setDownloadProgress(null);
    }
  }, [file, store, showToast, downloadProgress, pdfDoc]);

  // Save As handler: prompts user with native file picker to choose folder/name
  const handleSaveAs = useCallback(async () => {
    if (downloadProgress != null) return;
    trackEvent("download_clicked", { file_id: file.id, course_code: file.courseCode, file_type: file.type, source: "save_as" });
    setInModalToast(null);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    const fileName = file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;

    let fileHandle: any = null;

    if (typeof window !== "undefined" && "showSaveFilePicker" in window) {
      try {
        fileHandle = await (window as any).showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              description: "PDF Document",
              accept: { "application/pdf": [".pdf"] },
            },
          ],
        });
      } catch (pickerErr: any) {
        if (pickerErr?.name === "AbortError") {
          return;
        }
        fileHandle = null;
      }
    }

    setIsSavingAs(true);

    try {
      setDownloadProgress(25);
      let bytes = cachedBytesRef.current;
      if ((!bytes || bytes.byteLength === 0) && pdfDoc) {
        try {
          bytes = await pdfDoc.getData();
          cachedBytesRef.current = bytes;
        } catch {}
      }
      if (!bytes || bytes.byteLength === 0) {
        const signedUrl = await remoteDataSource.fetchFile(file.id);
        const res = await fetch(signedUrl);
        const buffer = await res.arrayBuffer();
        bytes = new Uint8Array(buffer);
        cachedBytesRef.current = bytes;
      }
      setDownloadProgress(75);

      let savedDirectly = false;
      if (fileHandle) {
        try {
          const writable = await fileHandle.createWritable();
          await writable.write(new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }));
          await writable.close();
          savedDirectly = true;
        } catch (writeErr: any) {
          if (writeErr?.name === "AbortError") return;
          console.warn("Direct file system write failed or restricted at target location, falling back to download:", writeErr);
          savedDirectly = false;
        }
      }

      // Browser download handoff cannot tell whether the user saves or cancels it.
      if (!savedDirectly) {
        const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
        triggerDownload(blob, fileName);
      }

      setDownloadProgress(95);
      try {
        await offlineStorage.save(file.id, bytes, {
          name: file.name,
          courseCode: file.courseCode,
        });
        setIsOfflineCached(true);
      } catch (storageErr) {
        console.warn("Offline storage cache failed:", storageErr);
      }

      if (savedDirectly) {
        try {
          const user = await authDataSource.getCurrentUser().catch(() => null);
          if (user?.id) {
            await fileHistory.add(user.id, "downloads", file);
            void store.getDownloads();
          }
        } catch {
          // History recording is best-effort after a confirmed filesystem write.
        }
        showToast(`Saved "${file.name}" successfully!`, "success");
      } else {
        showToast("Download requested. Complete or cancel it in your browser.", "info");
      }
    } catch (e) {
      console.warn("Save As failed:", e);
      showToast("Unable to save file. Please try again.", "error");
    } finally {
      setIsSavingAs(false);
      setDownloadProgress(null);
    }
  }, [file, store, showToast, downloadProgress, pdfDoc]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const subtitle = file.description || file.courseCode || "";
  const headerTitle = subtitle ? `${file.name} : ${subtitle}` : file.name;

  return (
    <div
      className={`sp-pdf-preview-backdrop${expanded ? " sp-pdf-expanded" : ""}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${file.name}`}
    >
      <div
        className="sp-pdf-preview-dialog"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={handleDialogMouseMove}
        onMouseLeave={handleDialogMouseLeave}
      >
        <div
          className="sp-pdf-top-hover-zone"
          aria-hidden="true"
          onMouseEnter={() => {
            if (expanded) {
              if (hoverTimeoutRef.current) {
                clearTimeout(hoverTimeoutRef.current);
                hoverTimeoutRef.current = null;
              }
              setTopBarHovered(true);
            }
          }}
        />
        <div
          className={`sp-pdf-top-bars${topBarHovered ? " visible" : ""}`}
          onMouseEnter={() => {
            if (expanded) {
              if (hoverTimeoutRef.current) {
                clearTimeout(hoverTimeoutRef.current);
                hoverTimeoutRef.current = null;
              }
              setTopBarHovered(true);
            }
          }}
          onMouseLeave={() => {
            if (expanded) {
              if (!hoverTimeoutRef.current) {
                hoverTimeoutRef.current = setTimeout(() => {
                  setTopBarHovered(false);
                  hoverTimeoutRef.current = null;
                }, 200);
              }
            }
          }}
        >
        {/* 1. Header Bar matching StudyPortal brand & user screenshot */}
        <header className="sp-pdf-preview-header">
          <div className="sp-pdf-header-title" title={headerTitle}>
            {headerTitle}
          </div>
          <div className="sp-pdf-header-actions">
            <button type="button" className="sp-pdf-fullscreen-btn" onClick={() => void toggleFullscreen()}
              onPointerUp={(e) => e.currentTarget.blur()}
              aria-label={expanded ? "Exit fullscreen" : "Enter fullscreen"} title={expanded ? "Exit fullscreen (F)" : "Fullscreen (F)"} aria-pressed={expanded}>
              {expanded ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 3v5H3m18 0h-5V3M3 16h5v5m8 0v-5h5" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5" />
                </svg>
              )}
            </button>
          <button
            className="sp-pdf-close-btn"
            onClick={onClose}
            onPointerUp={(e) => e.currentTarget.blur()}
            aria-label="Close Preview (Esc)"
            title="Close (Esc)"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          </div>
        </header>

        {/* 2. Secondary Toolbar matching user screenshot */}
        <nav className="sp-pdf-toolbar" aria-label="PDF Controls">
          <div className="sp-pdf-toolbar-group">
            {/* Page indicator & navigation */}
            <button
              className="sp-pdf-tool-btn"
              disabled={currentPage <= 1}
              onClick={() => scrollToPage(currentPage - 1)}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Previous page (Left Arrow)"
              aria-label="Previous page"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
              </svg>
            </button>

            <div className="sp-pdf-page-box">
              <input
                type="number"
                min={1}
                max={numPages || 1}
                value={currentPage}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 1 && val <= numPages) {
                    scrollToPage(val);
                  }
                }}
                className="sp-pdf-page-input"
                aria-label="Current page number"
              />
              <span className="sp-pdf-page-total">of {numPages || 1}</span>
            </div>

            <button
              className="sp-pdf-tool-btn"
              disabled={currentPage >= numPages}
              onClick={() => scrollToPage(currentPage + 1)}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Next page (Right Arrow)"
              aria-label="Next page"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
              </svg>
            </button>

            <span className="sp-pdf-tool-divider" />


            {/* Rotate clockwise */}
            <button
              className="sp-pdf-tool-btn"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Rotate 90 degrees"
              aria-label="Rotate"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.85.99 6.57 2.57L21 8" />
                <polyline points="21 3 21 8 16 8" />
              </svg>
            </button>

            {/* Zoom controls */}
            <button
              className="sp-pdf-tool-btn"
              onClick={() => setScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))))}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Zoom out (-)"
              aria-label="Zoom out"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <span className="sp-pdf-zoom-text" title="Current Zoom">{Math.round(scale * 100)}%</span>

            <button
              className="sp-pdf-tool-btn"
              onClick={() => setScale((s) => Math.min(3.0, Number((s + 0.15).toFixed(2))))}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Zoom in (+)"
              aria-label="Zoom in"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <button
              className="sp-pdf-tool-btn"
              onClick={() => { setScale(1.0); setFitWidth(true); }}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Fit page to available width"
              aria-label="Fit to width"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 5v14M20 5v14M5 12h14m-4-4 4 4-4 4M9 8l-4 4 4 4" />
              </svg>
            </button>

            <button
              className={`sp-pdf-tool-btn sp-pdf-lock-btn${lockHorizontalScroll ? " active" : ""}`}
              onClick={toggleLockHorizontalScroll}
              onPointerUp={(e) => e.currentTarget.blur()}
              title={lockHorizontalScroll ? "Unlock horizontal scroll (H)" : "Lock horizontal scroll (H)"}
              aria-label={lockHorizontalScroll ? "Unlock horizontal scroll" : "Lock horizontal scroll"}
              aria-pressed={lockHorizontalScroll}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d={lockHorizontalScroll ? "M8 11V7a4 4 0 0 1 8 0v4" : "M8 11V7a4 4 0 0 1 7.5-2"} />
                <path d="M2 16h1M21 16h1" />
              </svg>
            </button>
          </div>

          {/* Right side actions: Status Badge + Save As + Download + Print */}
          <div className="sp-pdf-toolbar-group">
            {isOfflineCached ? (
              <span className="sp-pdf-badge-offline" title="Cached in browser storage for offline access">
                Offline
              </span>
            ) : (
              <span className="sp-pdf-badge-streaming" title="Streaming from secure storage">
                Online
              </span>
            )}

            {/* Like Button */}
            <button
              className={`sp-pdf-like-btn${modalLiked ? " liked" : ""}`}
              onClick={() => void handleToggleLikeModal()}
              title={modalLiked ? "Liked" : "Like"}
              aria-label={modalLiked ? "Liked" : "Like"}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill={modalLiked ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={modalLiked ? 2.3 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </button>

            {/* Save to Project Button */}
            <button
              className="sp-pdf-action-btn sp-pdf-project-btn"
              onClick={() => uiHost.openSaveToProject(file)}
              title="Save to Project: organize in your mid-term or exam collection"
              aria-label="Save to Project"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                <line x1="12" y1="11" x2="12" y2="17" />
                <line x1="9" y1="14" x2="15" y2="14" />
              </svg>
              <span>Project</span>
            </button>

            {/* Save As Button */}
            <button
              className="sp-pdf-action-btn sp-pdf-save-as-btn"
              onClick={() => void handleSaveAs()}
              disabled={downloadProgress != null || isSavingAs}
              title="Save As: Choose a folder on your computer to save this file"
              aria-label="Save As"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              <span>{isSavingAs ? "Saving..." : "Save As..."}</span>
            </button>

            {/* Download Button */}
            <button
              className={`sp-pdf-action-btn sp-pdf-download-btn ${downloadProgress != null ? "downloading" : ""}`}
              onClick={() => void handleDownload()}
              disabled={downloadProgress != null}
              title="Download file to computer & track in history"
              aria-label="Download PDF"
            >
              <img
                src="/svgs/download_icon.svg"
                alt=""
                width={13}
                height={13}
                className="sp-pdf-download-icon"
              />
              <span>
                {downloadProgress != null
                  ? `${downloadProgress}%`
                  : "Download"}
              </span>
            </button>

            {/* Print Button */}
            <button
              className="sp-pdf-tool-btn"
              onClick={handlePrint}
              onPointerUp={(e) => e.currentTarget.blur()}
              title="Print Document"
              aria-label="Print Document"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
            </button>
          </div>
        </nav>
        </div>

        {/* 3. Document Workspace with continuous document flow */}
        <main
          ref={viewportRef}
          className={`sp-pdf-canvas-viewport${lockHorizontalScroll ? " sp-pdf-lock-hscroll" : ""}`}
          onScroll={handleViewportScroll}
          onClick={handleViewportClick}
        >
          {pinchZoomDisplay !== null && (
            <div className="sp-pdf-pinch-indicator" role="status" aria-live="polite">
              {pinchZoomDisplay}%
            </div>
          )}

          {loading && (
            <div className="sp-pdf-state-card" aria-label="Loading document">
              <div className="sp-pdf-spinner" />
            </div>
          )}

          {errorMsg && !loading && (
            <div className="sp-pdf-state-card error">
              <div style={{ color: "var(--sp-red)" }}>
                <ErrorOutlineIcon size={40} />
              </div>
              <h3 className="sp-pdf-error-title">Unable to preview document</h3>
              <p className="sp-pdf-state-text">{errorMsg}</p>
              <div className="sp-pdf-error-actions">
                <button
                  className="sp-btn-primary"
                  onClick={() => void handleDownload()}
                >
                  Try Direct Download
                </button>
                <button className="sp-outlined-btn" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          )}

          {!loading && !errorMsg && pdfDoc && (
            <div className="sp-pdf-document-flow" ref={flowRef}>
              {Array.from({ length: numPages || 1 }, (_, i) => i + 1).map((pageNum) => (
                <PdfPageView
                  onRendered={handlePageRendered}
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  scale={scale}
                  rotation={rotation}
                  defaultDimensions={defaultPageDimensions}
                  viewportRef={viewportRef}
                  containerWidth={containerWidth}
                  fillWidth={expanded || fitWidth}
                />
              ))}
            </div>
          )}
        </main>

        {inModalToast && (
          <div
            className={`sp-pdf-inmodal-toast ${inModalToast.type}`}
            role="status"
            aria-live="polite"
          >
            {inModalToast.type === "success" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38c84b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : inModalToast.type === "info" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" /><path d="M12 11v6m0-10v1" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            )}
            <span>{inModalToast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
