/// Port of google_auth_page.dart, grown into a proper website sign-in:
/// a royal-blue brand panel beside the sign-in card on desktop.
import { useAuth } from "../auth/AuthContext";
import { useSPSnackbar } from "../services/snackbar";
import { SPMaterialButton } from "../components/SPMaterialButton";
import { Loader } from "../components/Loader";

function CheckIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
  );
}

export function GoogleAuthPage() {
  const { state, signInWithGoogle } = useAuth();
  const snackbar = useSPSnackbar();

  if (state.kind === "loading") return <Loader />;

  return (
    <div className="sp-auth-page">
      <div className="sp-auth-brand">
        <div className="row">
          <img src="/svgs/logo.png" alt="" />
          <span>StudyPortal</span>
        </div>
        <h1>
          Every note, tutorial and past paper your courses need — in one place.
        </h1>
        <ul>
          <li>
            <CheckIcon />
            Browse material by department and course code
          </li>
          <li>
            <CheckIcon />
            Pin courses and bookmark the files you keep coming back to
          </li>
          <li>
            <CheckIcon />
            Upload your own notes or request what's missing
          </li>
        </ul>
      </div>
      <div className="sp-auth-panel">
        <div className="sp-auth-column">
          <img className="sp-auth-logo" src="/svgs/logo.png" alt="StudyPortal" />
          <h2>Sign in to StudyPortal</h2>
          <p className="sp-auth-sub">
            Use your institute Google account to continue.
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
      </div>
    </div>
  );
}
