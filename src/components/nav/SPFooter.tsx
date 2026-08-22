/// The site footer that ends every page: brand line, honest in-app links and
/// the SDSLabs credit carried over from the Flutter profile screen.
import { useDestinationNav } from "../../navigation/StudyPortalMain";
import type { SPPage } from "../../navigation/StudyPortalMain";

const LINKS: { label: string; page: SPPage }[] = [
  { label: "Explore", page: { type: "explore" } },
  { label: "Upload", page: { type: "upload" } },
  { label: "Request files", page: { type: "request" } },
  { label: "Activity", page: { type: "activity" } },
];

export function SPFooter() {
  const nav = useDestinationNav();
  return (
    <footer className="sp-footer">
      <div className="sp-footer-inner">
        <div className="sp-footer-brand">
          <img src="/svgs/logo.png" alt="" />
          <span>StudyPortal</span>
        </div>
        <nav className="sp-footer-links" aria-label="Footer">
          {LINKS.map((l) => (
            <button key={l.label} onClick={() => nav.push(l.page)}>
              {l.label}
            </button>
          ))}
        </nav>
        <div className="sp-footer-meta">
          <span>© {new Date().getFullYear()} StudyPortal</span>
          <img src="/svgs/sdslabs.svg" alt="SDSLabs" />
        </div>
      </div>
    </footer>
  );
}
