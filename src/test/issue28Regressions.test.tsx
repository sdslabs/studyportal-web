import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthLandingLayout } from "../components/AuthLandingLayout";
import { BackendFailureView } from "../components/ConnectivityAwareFailureView";
import { NewProjectCard } from "../components/ProjectCard";
import { PdfPreviewModal } from "../components/PdfPreviewModal";
import { AuthProvider } from "../auth/AuthContext";
import { SnackbarProvider } from "../services/snackbar";
import { StoreProvider } from "../store/store";
import { offlineStorage } from "../services/offlineStorage";
import { remoteDataSource } from "../api/remoteDataSource";

vi.mock("../components/AuthFeatureShowcase", () => ({
  AuthFeatureShowcase: () => <div data-testid="auth-showcase">Showcase</div>,
}));

describe("Issue #28 UI Regressions and Enhancements", () => {
  it("does not render AppearanceControl on the login/landing layout", () => {
    const { container } = render(
      <AuthLandingLayout>
        <button type="button">Sign in with Google</button>
      </AuthLandingLayout>,
    );

    expect(screen.getByText("Sign in with Google")).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: /appearance/i })).not.toBeInTheDocument();
    expect(container.querySelector(".sp-appearance-control")).not.toBeInTheDocument();
  });

  it("renders NewProjectCard with sp-new-project-card class", () => {
    const onClick = vi.fn();
    const { container } = render(<NewProjectCard onClick={onClick} />);
    const card = container.querySelector(".sp-new-project-card");
    expect(card).toBeInTheDocument();
    expect(screen.getByText("Create New Project")).toBeInTheDocument();

    fireEvent.click(card!);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("renders BackendFailureView with polished fallback and retry action", () => {
    const onRetry = vi.fn();
    const onSecondary = vi.fn();

    render(
      <BackendFailureView
        title="StudyPortal is temporarily unavailable"
        message="502 Bad Gateway"
        onRetry={onRetry}
        onSecondaryAction={onSecondary}
        secondaryActionText="Return to Sign In"
      />,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("StudyPortal is temporarily unavailable")).toBeInTheDocument();
    expect(screen.getByText(/We couldn't connect to StudyPortal servers/)).toBeInTheDocument();
    expect(screen.getByText("502 Bad Gateway")).toBeInTheDocument();

    const retryBtn = screen.getByRole("button", { name: /^Retry$/ });
    expect(retryBtn).toBeInTheDocument();
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalledOnce();

    const secondaryBtn = screen.getByRole("button", { name: "Return to Sign In" });
    expect(secondaryBtn).toBeInTheDocument();
    fireEvent.click(secondaryBtn);
    expect(onSecondary).toHaveBeenCalledOnce();
  });

  it("renders top hover zone and handles hover and mouse movements in PDF preview fullscreen", async () => {
    vi.spyOn(offlineStorage, "get").mockResolvedValue(null);
    vi.spyOn(remoteDataSource, "fetchFile").mockResolvedValue("https://s3.example.com/mock.pdf");

    const mockFile = {
      id: "f-1",
      name: "Lecture1.pdf",
      s3Url: "https://s3.example.com/mock.pdf",
      downloads: 0,
      likes: 0,
      courseCode: "CS-101",
      year: 2026,
      type: "notes",
      mimeType: "application/pdf",
    };

    const close = vi.fn();
    const { container } = render(
      <AuthProvider>
        <SnackbarProvider>
          <StoreProvider>
            <PdfPreviewModal file={mockFile as any} onClose={close} />
          </StoreProvider>
        </SnackbarProvider>
      </AuthProvider>,
    );

    const dialog = container.querySelector(".sp-pdf-preview-dialog")!;
    expect(dialog).toBeInTheDocument();

    const topHoverZone = container.querySelector(".sp-pdf-top-hover-zone");
    expect(topHoverZone).toBeInTheDocument();

    const topBars = container.querySelector(".sp-pdf-top-bars");
    expect(topBars).toBeInTheDocument();

    // Toggle fullscreen to expanded
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));

    // Entering the top hover zone immediately reveals top bars
    fireEvent.mouseEnter(topHoverZone!);
    expect(topBars).toHaveClass("visible");

    // Simulating mouse leave hides top bars
    fireEvent.mouseLeave(dialog);
    expect(topBars).not.toHaveClass("visible");

    // Moving mouse anywhere within the expanded 88px navbar area reveals top bars
    fireEvent.mouseMove(dialog, { clientY: 75 });
    expect(topBars).toHaveClass("visible");

    // Simulating mouse leave hides top bars again
    fireEvent.mouseLeave(dialog);
    expect(topBars).not.toHaveClass("visible");
  });
});
