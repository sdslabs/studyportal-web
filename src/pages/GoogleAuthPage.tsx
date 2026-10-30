import { AppearanceControl } from "../components/AppearanceControl";
import { useAuth } from "../auth/AuthContext";
import { useSPSnackbar } from "../services/snackbar";
import { SPMaterialButton } from "../components/SPMaterialButton";
import { AuthPageSkeleton } from "../components/Loader";

function BulletIcon() {
  return (
    <svg width={7} height={7} viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
      <circle cx="4" cy="4" r="3.5" />
    </svg>
  );
}

export function GoogleAuthPage() {
  const { state, signInWithGoogle } = useAuth();
  const snackbar = useSPSnackbar();

  if (state.kind === "loading") return <AuthPageSkeleton />;

  return (
    <div className="sp-auth-page">
      <div className="sp-auth-brand">
        <div className="row">
          <img src="/brand/studyportal-white.svg" alt="" />
          <div className="sp-auth-brand-text">
            <span>StudyPortal</span>
          </div>
        </div>
        <h1>All your course material, in one place.</h1>
        <ul>
          <li>
            <BulletIcon />
            Browse material by department and course code
          </li>
          <li>
            <BulletIcon />
            Pin your courses and bookmark key files
          </li>
          <li>
            <BulletIcon />
            Upload notes or request missing material
          </li>
        </ul>
      </div>
      <div className="sp-auth-panel">
        <div className="sp-auth-appearance"><AppearanceControl /></div>
        <div className="sp-auth-column">
          <img className="sp-auth-logo" src="/brand/studyportal.svg" alt="StudyPortal" />
          <h2>Sign in to StudyPortal</h2>
          <p className="sp-auth-sub">
            Use your institute Google account to continue
          </p>
          <div className="sp-auth-btn">
            <SPMaterialButton
              text="Sign in with Google"
              icon={<img src="/svgs/google_logo.svg" alt="" />}
              onTap={() =>
                signInWithGoogle().catch((e) => snackbar(String(e)))
              }
            />
          </div>
          <div className="sp-auth-note">Sign in using your IITR email ID</div>
        </div>
        <div className="sp-auth-footer">
          <a
            href="https://sdslabs.co"
            target="_blank"
            rel="noopener noreferrer"
            className="sp-auth-sdslabs-pill"
            title="SDSLabs"
          >
            <img src="/svgs/sdslabs.svg" alt="Made with ❤️ by SDSLabs" />
          </a>
        </div>
      </div>
    </div>
  );
}

