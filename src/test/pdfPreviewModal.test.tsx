import "fake-indexeddb/auto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { PdfPreviewModal } from "../components/PdfPreviewModal";
import type { SPFile } from "../types";
import { offlineStorage } from "../services/offlineStorage";
import { remoteDataSource } from "../api/remoteDataSource";
import { StoreProvider } from "../store/store";
import { SnackbarProvider } from "../services/snackbar";

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    state: { kind: "authenticated", user: { id: "test-user", name: "User" } },
  }),
}));

const mockFile: SPFile = {
  id: "test-file-999",
  name: "MIN_101 quiz papers",
  courseCode: "MIN-101",
  s3Url: "https://example.com/min101.pdf",
  status: "approved",
  description: "Previous year quiz question papers for MIN-101",
  type: "pyq",
  requestId: null,
};

const minimalPdf = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x31, 0x20, 0x30, 0x20, 0x6f, 0x62, 0x6a,
  0x3c, 0x3c, 0x2f, 0x54, 0x79, 0x70, 0x65, 0x2f, 0x43, 0x61, 0x74, 0x61, 0x6c, 0x6f, 0x67, 0x2f,
  0x50, 0x61, 0x67, 0x65, 0x73, 0x20, 0x32, 0x20, 0x30, 0x20, 0x52, 0x3e, 0x3e, 0x65, 0x6e, 0x64,
  0x6f, 0x62, 0x6a, 0x0a, 0x32, 0x20, 0x30, 0x20, 0x6f, 0x62, 0x6a, 0x3c, 0x3c, 0x2f, 0x54, 0x79,
  0x70, 0x65, 0x2f, 0x50, 0x61, 0x67, 0x65, 0x73, 0x2f, 0x43, 0x6f, 0x75, 0x6e, 0x74, 0x20, 0x31,
  0x2f, 0x4b, 0x69, 0x64, 0x73, 0x5b, 0x33, 0x20, 0x30, 0x20, 0x52, 0x5d, 0x3e, 0x3e, 0x65, 0x6e,
  0x64, 0x6f, 0x62, 0x6a, 0x0a, 0x33, 0x20, 0x30, 0x20, 0x6f, 0x62, 0x6a, 0x3c, 0x3c, 0x2f, 0x54,
  0x79, 0x70, 0x65, 0x2f, 0x50, 0x61, 0x67, 0x65, 0x2f, 0x50, 0x61, 0x72, 0x65, 0x6e, 0x74, 0x20,
  0x32, 0x20, 0x30, 0x20, 0x52, 0x2f, 0x4d, 0x65, 0x64, 0x69, 0x61, 0x42, 0x6f, 0x78, 0x5b, 0x30,
  0x20, 0x30, 0x20, 0x33, 0x30, 0x30, 0x20, 0x33, 0x30, 0x30, 0x5d, 0x3e, 0x3e, 0x65, 0x6e, 0x64,
  0x6f, 0x62, 0x6a, 0x0a, 0x78, 0x72, 0x65, 0x66, 0x0a, 0x30, 0x20, 0x34, 0x0a, 0x30, 0x30, 0x30,
  0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x20, 0x36, 0x35, 0x35, 0x33, 0x35, 0x20, 0x66, 0x0a,
  0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x31, 0x30, 0x20, 0x30, 0x30, 0x30, 0x30, 0x30,
  0x20, 0x6e, 0x0a, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x35, 0x33, 0x20, 0x30, 0x30,
  0x30, 0x30, 0x30, 0x20, 0x6e, 0x0a, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x31, 0x30, 0x32,
  0x20, 0x30, 0x30, 0x30, 0x30, 0x30, 0x20, 0x6e, 0x0a, 0x74, 0x72, 0x61, 0x69, 0x6c, 0x65, 0x72,
  0x3c, 0x3c, 0x2f, 0x53, 0x69, 0x7a, 0x65, 0x20, 0x34, 0x2f, 0x52, 0x6f, 0x6f, 0x74, 0x20, 0x31,
  0x20, 0x30, 0x20, 0x52, 0x3e, 0x3e, 0x0a, 0x73, 0x74, 0x61, 0x72, 0x74, 0x78, 0x72, 0x65, 0x66,
  0x0a, 0x31, 0x37, 0x38, 0x0a, 0x25, 0x25, 0x45, 0x4f, 0x46, 0x0a,
]);

describe("PdfPreviewModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders header title and toolbar matching user design", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(null);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => minimalPdf.buffer,
    }));

    const onClose = vi.fn();

    render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    // Title should be present matching screenshot
    expect(screen.getByText(/MIN_101 quiz papers : Previous year quiz question papers for MIN-101/)).toBeInTheDocument();

    // Toolbar buttons
    expect(screen.getByLabelText("Save As")).toBeInTheDocument();
    expect(screen.getByLabelText("Download PDF")).toBeInTheDocument();
    expect(screen.getByLabelText("Rotate")).toBeInTheDocument();
    expect(screen.getByLabelText("Zoom in")).toBeInTheDocument();
    expect(screen.getByLabelText("Zoom out")).toBeInTheDocument();

    // Wait for document to load
    await waitFor(() => {
      expect(screen.getByText(/of 1/)).toBeInTheDocument();
    });

    // Close on button click
    const closeBtn = screen.getByLabelText("Close Preview (Esc)");
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalled();
  });

  it("closes when clicking outside the dialog on the backdrop", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const onClose = vi.fn();

    render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Offline")).toBeInTheDocument();
    });

    const backdrop = screen.getByRole("dialog");
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("supports zoom controls and fit-to-width resetting", async () => {
    const dummyBytes = new Uint8Array([37, 80, 68, 70]);
    vi.spyOn(offlineStorage, "get").mockResolvedValue(dummyBytes);

    const onClose = vi.fn();
    render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Offline")).toBeInTheDocument();
    });

    // Default zoom is 100% (Fit to width)
    expect(screen.getByText("100%")).toBeInTheDocument();

    // Zoom in
    const zoomInBtn = screen.getByLabelText("Zoom in");
    fireEvent.click(zoomInBtn);
    expect(screen.getByText("115%")).toBeInTheDocument();

    // Zoom out
    const zoomOutBtn = screen.getByLabelText("Zoom out");
    fireEvent.click(zoomOutBtn);
    expect(screen.getByText("100%")).toBeInTheDocument();

    // Zoom out further
    fireEvent.click(zoomOutBtn);
    expect(screen.getByText("85%")).toBeInTheDocument();

    // Reset Zoom / Fit to Width
    const fitToWidthBtn = screen.getByLabelText("Fit to width");
    fireEvent.click(fitToWidthBtn);
    expect(screen.getByText("100%")).toBeInTheDocument();

    // Rotate document
    const rotateBtn = screen.getByLabelText("Rotate");
    fireEvent.click(rotateBtn);
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("supports toggling horizontal scroll lock via button and H shortcut", async () => {
    const dummyBytes = new Uint8Array([37, 80, 68, 70]);
    vi.spyOn(offlineStorage, "get").mockResolvedValue(dummyBytes);

    const onClose = vi.fn();
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Offline")).toBeInTheDocument();
    });

    const viewport = container.querySelector(".sp-pdf-canvas-viewport");
    expect(viewport).toBeInTheDocument();
    expect(viewport).not.toHaveClass("sp-pdf-lock-hscroll");

    const lockBtn = screen.getByLabelText("Lock horizontal scroll");
    expect(lockBtn).toHaveAttribute("aria-pressed", "false");
    expect(lockBtn).not.toHaveClass("active");

    // Click to lock
    fireEvent.click(lockBtn);
    expect(screen.getByLabelText("Unlock horizontal scroll")).toHaveAttribute("aria-pressed", "true");
    expect(viewport).toHaveClass("sp-pdf-lock-hscroll");

    // Click to unlock
    fireEvent.click(screen.getByLabelText("Unlock horizontal scroll"));
    expect(screen.getByLabelText("Lock horizontal scroll")).toHaveAttribute("aria-pressed", "false");
    expect(viewport).not.toHaveClass("sp-pdf-lock-hscroll");

    // Toggle via 'H' keyboard shortcut
    fireEvent.keyDown(window, { key: "h" });
    expect(screen.getByLabelText("Unlock horizontal scroll")).toHaveAttribute("aria-pressed", "true");
    expect(viewport).toHaveClass("sp-pdf-lock-hscroll");

    // Press 'h' again to unlock
    fireEvent.keyDown(window, { key: "h" });
    expect(screen.getByLabelText("Lock horizontal scroll")).toHaveAttribute("aria-pressed", "false");
    expect(viewport).not.toHaveClass("sp-pdf-lock-hscroll");
  });

  it("renders a textLayer container on rendered page wrappers for text selection", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);

    const onClose = vi.fn();
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      const pageWrapper = container.querySelector(".sp-pdf-page-wrapper") as HTMLElement;
      expect(pageWrapper).toBeInTheDocument();
      const textLayer = pageWrapper?.querySelector(".textLayer") as HTMLElement;
      expect(textLayer).toBeInTheDocument();
      expect(pageWrapper.style.getPropertyValue("--scale-round-x")).toBe("1px");
      expect(pageWrapper.style.getPropertyValue("--scale-round-y")).toBe("1px");
      expect(pageWrapper.style.getPropertyValue("--total-scale-factor")).toBeTruthy();
    });
  });

  it("copies clean normalized plain text without fragmented HTML spans", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);

    const onClose = vi.fn();
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(container.querySelector(".sp-pdf-page-wrapper")).toBeInTheDocument();
    });

    const viewport = container.querySelector(".sp-pdf-canvas-viewport") as HTMLElement;
    expect(viewport).toBeInTheDocument();

    const mockSelection = {
      rangeCount: 1,
      isCollapsed: false,
      anchorNode: viewport.querySelector(".sp-pdf-page-wrapper"),
      toString: () => "Let σ ∈ Sn be a product of disjoint cycles\0",
    };
    vi.spyOn(document, "getSelection").mockReturnValue(mockSelection as any);

    const setDataMock = vi.fn();
    const clipboardEvent = new Event("copy", { bubbles: true, cancelable: true });
    Object.defineProperty(clipboardEvent, "clipboardData", {
      value: { setData: setDataMock },
    });

    viewport.dispatchEvent(clipboardEvent);

    expect(setDataMock).toHaveBeenCalledWith(
      "text/plain",
      "Let σ ∈ Sn be a product of disjoint cycles"
    );
  });

  it("falls back to browser download when Save As fails at a restricted location", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);

    // Mock showSaveFilePicker returning a handle whose createWritable throws
    (window as any).showSaveFilePicker = vi.fn().mockResolvedValue({
      createWritable: vi.fn().mockRejectedValue(new Error("Permission denied for this location")),
    });

    const onClose = vi.fn();
    render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Offline")).toBeInTheDocument();
    });

    const saveAsBtn = screen.getByLabelText("Save As");
    fireEvent.click(saveAsBtn);

    // Should successfully save without throwing an error to the user
    await waitFor(() => {
      expect(screen.getByText("Download requested. Complete or cancel it in your browser.")).toBeInTheDocument();
      expect(screen.queryByText(/Saved "/)).not.toBeInTheDocument();
    });
  });

  it("closes the modal when Escape key is pressed", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf);
    const onClose = vi.fn();

    render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Offline")).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders the preview canvas viewport cleanly without experimental switcher", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf);
    const onClose = vi.fn();

    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={onClose} />
        </StoreProvider>
      </SnackbarProvider>
    );

    const viewport = container.querySelector(".sp-pdf-canvas-viewport") as HTMLElement;
    expect(viewport).toBeInTheDocument();

    // The temporary tester widget should NOT be present
    expect(screen.queryByText("Preview BG Color")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Open background color switcher")).not.toBeInTheDocument();
  });
});



describe("PDF fullscreen and nested dialog controls", () => {
  it("expands the viewer even when native fullscreen is denied, and Escape restores its size before closing", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(null);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);
    const request = vi.fn().mockRejectedValue(new Error("Fullscreen denied"));
    Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: request });
    const close = vi.fn();
    render(<SnackbarProvider><StoreProvider><PdfPreviewModal file={mockFile} onClose={close} /></StoreProvider></SnackbarProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(screen.getByRole("dialog")).toHaveClass("sp-pdf-expanded");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog")).not.toHaveClass("sp-pdf-expanded");
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
    delete (document.documentElement as any).requestFullscreen;
  });

  it("does not handle Escape or zoom shortcuts while a project dialog is above the preview", () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(null);
    const close = vi.fn();
    render(<SnackbarProvider><StoreProvider><PdfPreviewModal active={false} file={mockFile} onClose={close} /></StoreProvider></SnackbarProvider>);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "+" });
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("supports touch pinch-to-zoom gesture on mobile", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={vi.fn()} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await screen.findByText("Offline");
    const viewport = container.querySelector(".sp-pdf-canvas-viewport") as HTMLElement;
    expect(viewport).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();

    // Start 2-finger touch with 100px distance
    const touch1 = { clientX: 100, clientY: 200 };
    const touch2 = { clientX: 200, clientY: 200 };
    fireEvent.touchStart(viewport, {
      touches: [touch1, touch2],
    });

    // Move fingers apart to 150px distance (1.5x zoom)
    const moveTouch1 = { clientX: 75, clientY: 200 };
    const moveTouch2 = { clientX: 225, clientY: 200 };
    fireEvent.touchMove(viewport, {
      touches: [moveTouch1, moveTouch2],
    });

    // End touch gesture
    fireEvent.touchEnd(viewport, {
      touches: [],
      changedTouches: [moveTouch1, moveTouch2],
    });

    await waitFor(() => {
      expect(screen.getByText("150%")).toBeInTheDocument();
    });
  });

  it("supports single-finger double-tap to zoom in and reset", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={vi.fn()} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await screen.findByText("Offline");
    const viewport = container.querySelector(".sp-pdf-canvas-viewport") as HTMLElement;
    expect(screen.getByText("100%")).toBeInTheDocument();

    // First tap
    fireEvent.touchStart(viewport, {
      touches: [{ clientX: 120, clientY: 150 }],
    });
    fireEvent.touchEnd(viewport, {
      touches: [],
    });

    // Second tap 100ms later (within 300ms window)
    fireEvent.touchStart(viewport, {
      touches: [{ clientX: 122, clientY: 152 }],
    });
    fireEvent.touchEnd(viewport, {
      touches: [],
    });

    await waitFor(() => {
      expect(screen.getByText("180%")).toBeInTheDocument();
    });

    // Double-tap again to reset back to 100%
    fireEvent.touchStart(viewport, {
      touches: [{ clientX: 120, clientY: 150 }],
    });
    fireEvent.touchEnd(viewport, {
      touches: [],
    });

    fireEvent.touchStart(viewport, {
      touches: [{ clientX: 122, clientY: 152 }],
    });
    fireEvent.touchEnd(viewport, {
      touches: [],
    });

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeInTheDocument();
    });
  });

  it("preserves native double-tap selection on text elements without triggering zoom", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={vi.fn()} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await screen.findByText("Offline");
    const textLayer = await waitFor(() => {
      const el = container.querySelector(".textLayer");
      expect(el).toBeInTheDocument();
      return el as HTMLElement;
    });

    expect(screen.getByText("100%")).toBeInTheDocument();

    // Touch pointerdown should NOT add selecting class (which would block mobile handles)
    fireEvent.pointerDown(textLayer, { pointerType: "touch" });
    expect(textLayer).not.toHaveClass("selecting");

    // Mouse pointerdown DOES add selecting class for desktop drag selection
    fireEvent.pointerDown(textLayer, { pointerType: "mouse" });
    expect(textLayer).toHaveClass("selecting");
    fireEvent.pointerUp(document);
    expect(textLayer).not.toHaveClass("selecting");

    // Double-tapping on textLayer does NOT trigger double-tap zoom (zoom stays 100%)
    fireEvent.touchStart(textLayer, {
      touches: [{ clientX: 120, clientY: 150 }],
    });
    fireEvent.touchEnd(textLayer, { touches: [] });

    fireEvent.touchStart(textLayer, {
      touches: [{ clientX: 122, clientY: 152 }],
    });
    fireEvent.touchEnd(textLayer, { touches: [] });

    // Zoom remains at 100% (not hijacked to 180%) so native selection handles can appear
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("supports trackpad pinch-to-zoom via ctrl+wheel", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    const { container } = render(
      <SnackbarProvider>
        <StoreProvider>
          <PdfPreviewModal file={mockFile} onClose={vi.fn()} />
        </StoreProvider>
      </SnackbarProvider>
    );

    await screen.findByText("Offline");
    const viewport = container.querySelector(".sp-pdf-canvas-viewport") as HTMLElement;
    expect(screen.getByText("100%")).toBeInTheDocument();

    // Pinch in (wheel deltaY < 0 with ctrlKey)
    fireEvent.wheel(viewport, {
      ctrlKey: true,
      deltaY: -35,
      clientX: 200,
      clientY: 200,
    });

    await waitFor(() => {
      expect(screen.getByText("142%")).toBeInTheDocument();
    });
  });
});


describe("Save As cancellation", () => {
  it("does not announce a save or start a fallback download when the picker is canceled", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(null);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue(mockFile.s3Url);
    const picker = vi.fn().mockRejectedValue(new DOMException("Canceled", "AbortError"));
    (window as any).showSaveFilePicker = picker;
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click");
    render(<SnackbarProvider><StoreProvider><PdfPreviewModal file={mockFile} onClose={vi.fn()} /></StoreProvider></SnackbarProvider>);
    fireEvent.click(screen.getByLabelText("Save As"));
    await waitFor(() => expect(picker).toHaveBeenCalledOnce());
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.queryByText(/Saved "/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Download requested/)).not.toBeInTheDocument();
    delete (window as any).showSaveFilePicker;
    anchorClick.mockRestore();
  });
});


describe("Confirmed filesystem saves", () => {
  it("only announces success after writing and closing the selected file", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    (window as any).showSaveFilePicker = vi.fn().mockResolvedValue({ createWritable: async () => ({ write, close }) });
    render(<SnackbarProvider><StoreProvider><PdfPreviewModal file={mockFile} onClose={vi.fn()} /></StoreProvider></SnackbarProvider>);
    await screen.findByText("Offline");
    fireEvent.click(screen.getByLabelText("Save As"));
    await waitFor(() => expect(screen.getByText(`Saved "${mockFile.name}" successfully!`)).toBeInTheDocument());
    expect(write).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    delete (window as any).showSaveFilePicker;
  });

  it("does not fall back or announce success when the filesystem write is canceled", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(minimalPdf.slice());
    (window as any).showSaveFilePicker = vi.fn().mockResolvedValue({
      createWritable: async () => ({ write: async () => { throw new DOMException("Canceled", "AbortError"); }, close: vi.fn() }),
    });
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click");
    render(<SnackbarProvider><StoreProvider><PdfPreviewModal file={mockFile} onClose={vi.fn()} /></StoreProvider></SnackbarProvider>);
    await screen.findByText("Offline");
    fireEvent.click(screen.getByLabelText("Save As"));
    await waitFor(() => expect(screen.getByLabelText("Save As")).toBeEnabled());
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.queryByText(/Saved "/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Download requested/)).not.toBeInTheDocument();
    delete (window as any).showSaveFilePicker;
    anchorClick.mockRestore();
  });
});
