import { AppearanceControl } from "../AppearanceControl";
import { useDestinationNav } from "../../navigation/StudyPortalMain";
import { GlobalSearch } from "./GlobalSearch";

export function TopBar() {
  const nav = useDestinationNav();
  return (
    <header className="sp-topbar">
      <div className="sp-topbar-brand-area">
        <button className="sp-brand" onClick={() => nav.switchTab(0)} aria-label="StudyPortal home">
          <img src="/brand/studyportal.svg" alt="" /><span>StudyPortal</span>

        </button>
      </div>
      <div className="sp-topbar-search"><GlobalSearch /></div>
      <AppearanceControl />
    </header>
  );
}
