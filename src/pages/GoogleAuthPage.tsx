import { useAuth } from "../auth/AuthContext";
import { useSPSnackbar } from "../services/snackbar";
import { SPMaterialButton } from "../components/SPMaterialButton";
import { AuthPageSkeleton } from "../components/Loader";
import { AuthLandingLayout } from "../components/AuthLandingLayout";

export function GoogleAuthPage() {
  const { state, signInWithGoogle } = useAuth();
  const snackbar = useSPSnackbar();

  if (state.kind === "loading") return <AuthPageSkeleton />;

  return (
    <AuthLandingLayout>
      <div className="sp-landing-signin-action">
        <SPMaterialButton
          text="Sign in with Google"
          icon={<img src="/svgs/google_logo.svg" alt="" />}
          onTap={() => signInWithGoogle().catch((e) => snackbar(String(e)))}
        />
      </div>
    </AuthLandingLayout>
  );
}
