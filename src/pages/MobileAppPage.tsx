import type { ReactNode } from "react";
import { useSPSnackbar } from "../services/snackbar";

export const SP_APK_URL = "/apk/studyportal.apk";

export function AndroidIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.6 9.48l1.84-3.18a.38.38 0 00-.66-.38l-1.86 3.22a11.32 11.32 0 00-9.84 0L5.22 5.92a.38.38 0 00-.66.38L6.4 9.48A10.81 10.81 0 001 18h22a10.81 10.81 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 111.25-1.25A1.25 1.25 0 017 15.25zm10 0a1.25 1.25 0 111.25-1.25 1.25 1.25 0 01-1.25 1.25z" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
    </svg>
  );
}

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="sp-apk-step">
      <span className="sp-apk-step-num">{n}</span>
      <div className="sp-apk-step-texts">
        <span className="sp-apk-step-title">{title}</span>
        <p>{children}</p>
      </div>
    </li>
  );
}

export function MobileAppPage({ onBack }: { onBack: () => void }) {
  const snackbar = useSPSnackbar();

  return (
    <div className="sp-apk-page">
      <header className="sp-apk-top">
        <button className="sp-back-btn" onClick={onBack} aria-label="Back to sign in">
          <BackIcon />
        </button>
        <div className="sp-brand">
          <img src="/svgs/logo.png" alt="" />
          <span>StudyPortal</span>
        </div>
      </header>
      <main className="sp-apk-main">
        <img className="sp-apk-logo" src="/svgs/logo.png" alt="" />
        <h1>StudyPortal for Android</h1>
        <p className="sp-apk-sub">
          The same notes, tutorials and past papers — as an app on your phone.
          Download the APK below and install it directly.
        </p>

        <div className="sp-apk-card">
          <a
            className="sp-material-btn sp-apk-dl"
            href={SP_APK_URL}
            download="studyportal.apk"
            onClick={() => snackbar("Downloading StudyPortal APK…")}
          >
            <AndroidIcon size={22} />
            <span className="label">Download APK</span>
          </a>
          <div className="sp-apk-meta">Version 1.0 · Requires Android 8.0+</div>
        </div>

        <ol className="sp-apk-steps">
          <Step n={1} title="Download the APK">
            Tap the button above. On a phone the download starts right away; on
            a computer, transfer the file to your phone afterwards.
          </Step>
          <Step n={2} title="Allow installs from this source">
            When you first open the file, Android will warn you that the app is
            from an unknown source because it isn't from the Play Store. Choose{" "}
            <b>Settings</b> in the prompt and toggle <b>Allow from this source</b>{" "}
            (on some devices: <b>Settings → Apps → Special access → Install
            unknown apps</b>).
          </Step>
          <Step n={3} title="Open the downloaded file">
            Pull down the notification shade and tap the finished download, or
            open your <b>Files</b> app → <b>Downloads</b> →{" "}
            <b>studyportal.apk</b>, then tap <b>Install</b>.
          </Step>
          <Step n={4} title="Sign in and you're in">
            Open StudyPortal from your app drawer and sign in with your
            institute Google account — your pinned courses and bookmarks stay
            in sync with the website.
          </Step>
        </ol>

        <div className="sp-apk-note">
          StudyPortal isn't published on the Play Store. Only download the APK
          from this website, and keep an eye out for updates here after new
          releases.
        </div>

        <button className="sp-text-btn sp-apk-back" onClick={onBack}>
          Back to sign in
        </button>
      </main>
    </div>
  );
}
