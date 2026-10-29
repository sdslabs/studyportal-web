import { useState, useEffect, useCallback, useRef } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { StoreProvider } from "./store/store";
import { SnackbarProvider, useSPSnackbar } from "./services/snackbar";
import {
  StudyPortalMain,
  RootNavigator,
  TabNavigator,
  type SPPage,
} from "./navigation/StudyPortalMain";
import { HomePageSkeleton, AuthPageSkeleton } from "./components/Loader";
import { secureStore } from "./services/storage";
import { ConnectivityAwareFailureView } from "./components/ConnectivityAwareFailureView";
import { GoogleAuthPage } from "./pages/GoogleAuthPage";
import {
  HomePage,
  SeeAllPinnedPage,
  SeeAllRecentPage,
  SeeAllBookmarkedPage,
  SeeAllDownloadedPage,
} from "./pages/HomePages";
import {
  ExplorePage,
  CourseListPage,
  FilesListPage,
} from "./pages/ExplorePages";
import {
  ProfilePage,
  UploadPage,
  RequestPage,
  ActivityPage,
  LogoutDialogContent,
} from "./pages/ProfilePages";
import {
  ProjectsListPage,
  ProjectDetailPage,
  SharedProjectPage,
} from "./pages/ProjectsPages";
import {
  UIHostContext,
  type SuccessSpec,
  type UIHostValue,
} from "./components/uiHost";
import { ReportSheet } from "./components/ReportSheet";
import { SPDialog, SuccessDialog } from "./components/SPDialog";
import { PdfPreviewModal } from "./components/PdfPreviewModal";
import { SaveToProjectModal } from "./components/SaveToProjectModal";

function renderPage(page: SPPage) {
  switch (page.type) {
    case "home":
      return <HomePage />;
    case "explore":
      return <ExplorePage />;
    case "projects":
      return <ProjectsListPage />;
    case "projectDetail":
      return <ProjectDetailPage projectId={page.projectId} />;
    case "sharedProject":
      return <SharedProjectPage token={page.token} />;
    case "profile":
      return <ProfilePage />;
    case "seeAllPinned":
      return <SeeAllPinnedPage />;
    case "seeAllRecent":
      return <SeeAllRecentPage />;
    case "seeAllBookmarked":
      return <SeeAllBookmarkedPage />;
    case "seeAllDownloaded":
      return <SeeAllDownloadedPage />;
    case "courseList":
      return (
        <CourseListPage
          branchId={page.branchId}
          branchName={page.branchName}
          branchColor={page.branchColor}
        />
      );
    case "filesList":
      return <FilesListPage courseCode={page.courseCode} />;
    case "upload":
      return <UploadPage />;
    case "request":
      return <RequestPage />;
    case "activity":
      return <ActivityPage />;
    default:
      return null;
  }
}

/// Port of auth_gate.dart: decides login vs app from the auth state.
function AuthGate() {
  const { state, checkAuth } = useAuth();
  const snackbar = useSPSnackbar();
  const [announcedLogout, setAnnouncedLogout] = useState(false);

  // Only show the snackbar when the user explicitly logs out
  // (listener in the original AuthGate).
  const isLoggedOut = state.kind === "loggedOut";
  const triggeredByUser = isLoggedOut && state.triggeredByUser;
  if (triggeredByUser && !announcedLogout) {
    setAnnouncedLogout(true);
    snackbar("Logged out successfully");
  }
  if (!isLoggedOut && announcedLogout) {
    setAnnouncedLogout(false);
  }

  if (state.kind === "initial" || state.kind === "loading") {
    // If the user has a cached session, they are returning to the app -> show HomePageSkeleton
    // If the user has no cached session or is on/signing in through the auth page -> show AuthPageSkeleton
    const hasCachedSession = secureStore.getUserData() != null;
    return hasCachedSession ? <HomePageSkeleton /> : <AuthPageSkeleton />;
  }
  if (state.kind === "error") {
    return (
      <ConnectivityAwareFailureView
        onRetry={() => void checkAuth()}
        onlineErrorBuilder={() => (
          <div className="sp-failure-view" role="alert">
            <div className="column">
              <h3>Unable to load StudyPortal</h3>
              <p>{state.error}</p>
              <button type="button" className="sp-text-btn" onClick={() => void checkAuth()}>Retry</button>
            </div>
          </div>
        )}
      />
    );
  }
  if (state.kind === "loggedIn")
    return <StudyPortalMain renderPage={renderPage} />;
  return <GoogleAuthPage />;
}

/// Hosts the global overlays: report bottom sheet, success dialogs and the
/// logout confirmation dialog — the showModalBottomSheet / showDialog calls
/// scattered through the Flutter app.
function UIOverlays({ children }: { children: React.ReactNode }) {
  const [reportFile, setReportFile] = useState<
    import("./types").SPFile | null
  >(null);
  const [previewFile, setPreviewFile] = useState<
    import("./types").SPFile | null
  >(null);
  const [saveToProjectFile, setSaveToProjectFile] = useState<
    import("./types").SPFile | null
  >(null);
  const [success, setSuccess] = useState<SuccessSpec | null>(null);
  const [logoutConfirm, setLogoutConfirm] = useState<(() => void) | null>(
    null,
  );

  const previewFileRef = useRef(previewFile);
  previewFileRef.current = previewFile;

  // Listen for browser / mobile system Back button:
  // When preview modal is active and popstate fires, dismiss the preview!
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onPopState = () => {
      if (previewFileRef.current != null) {
        setPreviewFile(null);
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openPreview = useCallback((file: import("./types").SPFile) => {
    try {
      if (typeof window !== "undefined" && window.history?.pushState) {
        window.history.pushState(
          { ...(window.history.state || {}), spModal: "pdf-preview" },
          "",
          window.location.href
        );
      }
    } catch {}
    setPreviewFile(file);
  }, []);

  const closePreview = useCallback(() => {
    setPreviewFile(null);
    try {
      if (typeof window !== "undefined" && window.history.state?.spModal === "pdf-preview") {
        window.history.back();
      }
    } catch {}
  }, []);

  const host: UIHostValue = {
    openReportSheet: (file) => setReportFile(file),
    openPreview,
    openSaveToProject: (file) => setSaveToProjectFile(file),
    showSuccess: (spec) => setSuccess(spec),
    showLogoutDialog: (onConfirm) => setLogoutConfirm(() => onConfirm),
  };

  return (
    <UIHostContext.Provider value={host}>
      {children}
      {saveToProjectFile != null && (
        <SaveToProjectModal
          file={saveToProjectFile}
          onClose={() => setSaveToProjectFile(null)}
        />
      )}
      {previewFile != null && (
        <PdfPreviewModal
          active={saveToProjectFile == null}
          file={previewFile}
          onClose={closePreview}
        />
      )}
      {reportFile != null && (
        <div className="sp-sheet-scrim" onClick={() => setReportFile(null)}>
          <ReportSheet file={reportFile} onClose={() => setReportFile(null)} />
        </div>
      )}
      {logoutConfirm != null && (
        <SPDialog onClose={() => setLogoutConfirm(null)}>
          <LogoutDialogContent
            onCancel={() => setLogoutConfirm(null)}
            onConfirm={() => {
              const fn = logoutConfirm;
              setLogoutConfirm(null);
              fn();
            }}
          />
        </SPDialog>
      )}
      {success != null && (
        <SuccessDialog
          title={success.title}
          message={success.message}
          onClose={() => setSuccess(null)}
          action={
            success.checkStatus ? (
              <button
                className="sp-text-btn"
                onClick={() => {
                  setSuccess(null);
                  // Switch to Profile tab (tab 3) and show Activity page with side nav intact
                  TabNavigator.switchTab(3, { type: "activity" });
                }}
              >
                Check Status
                <svg
                  width={20}
                  height={20}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 4l9 8-9 8V4z" />
                </svg>
              </button>
            ) : undefined
          }
        />
      )}
    </UIHostContext.Provider>
  );
}

/// Listens for the global 'unauthorized' CustomEvent (dispatched by client.ts
/// on any 401 response) and shows a snackbar so the user knows why they were
/// redirected to the login screen. Rendered null — no visual output of its own.
function UnauthorizedBridge() {
  const showSnackbar = useSPSnackbar();
  useEffect(() => {
    const handle = () =>
      showSnackbar("Session expired. Please sign in again.");
    window.addEventListener("unauthorized", handle);
    return () => window.removeEventListener("unauthorized", handle);
  }, [showSnackbar]);
  return null;
}

/// Checks the URL for ?error= parameter (e.g. from failed OAuth redirects)
/// and displays it via snackbar toast, then cleans the parameter from the URL.
function UrlErrorBridge() {
  const showSnackbar = useSPSnackbar();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err) {
      showSnackbar(err);
      const url = new URL(window.location.href);
      url.searchParams.delete("error");
      const cleanUrl = url.pathname + (url.search ? url.search : "");
      window.history.replaceState(window.history.state, document.title, cleanUrl);
    }
  }, [showSnackbar]);
  return null;
}

export default function App() {
  return (
    <SnackbarProvider>
      <AuthProvider>
        <StoreProvider>
          <UnauthorizedBridge />
          <UrlErrorBridge />
          <UIOverlays>
            <AuthGate />
          </UIOverlays>
        </StoreProvider>
      </AuthProvider>
    </SnackbarProvider>
  );
}
