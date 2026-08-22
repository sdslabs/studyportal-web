import { useState } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { StoreProvider } from "./store/store";
import { SnackbarProvider, useSPSnackbar } from "./services/snackbar";
import {
  StudyPortalMain,
  RootNavigator,
  type SPPage,
} from "./navigation/StudyPortalMain";
import { Loader } from "./components/Loader";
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
  UIHostContext,
  type SuccessSpec,
  type UIHostValue,
} from "./components/uiHost";
import { ReportSheet } from "./components/ReportSheet";
import { SPDialog, SuccessDialog } from "./components/SPDialog";

function renderPage(page: SPPage) {
  switch (page.type) {
    case "home":
      return <HomePage />;
    case "explore":
      return <ExplorePage />;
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
  const { state } = useAuth();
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
    return <Loader />;
  }
  if (state.kind === "error") {
    // Auth check failed — treat as logged out but keep the loader visible
    // only transiently; the original shows GoogleAuthPage for any non-logged-in state.
    return <GoogleAuthPage />;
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
  const [success, setSuccess] = useState<SuccessSpec | null>(null);
  const [logoutConfirm, setLogoutConfirm] = useState<(() => void) | null>(
    null,
  );

  const host: UIHostValue = {
    openReportSheet: (file) => setReportFile(file),
    showSuccess: (spec) => setSuccess(spec),
    showLogoutDialog: (onConfirm) => setLogoutConfirm(() => onConfirm),
  };

  return (
    <UIHostContext.Provider value={host}>
      {children}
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
                  // The request dialog routes to Activity on the ROOT
                  // navigator, covering the side rail too.
                  RootNavigator.push({ type: "activity" });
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

export default function App() {
  return (
    <SnackbarProvider>
      <AuthProvider>
        <StoreProvider>
          <UIOverlays>
            <AuthGate />
          </UIOverlays>
        </StoreProvider>
      </AuthProvider>
    </SnackbarProvider>
  );
}
