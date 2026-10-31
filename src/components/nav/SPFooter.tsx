/// The site footer that ends every page: brand line, honest in-app links and
/// the SDSLabs credit carried over from the Flutter profile screen.
export function SPFooter() {
  return (
    <footer className="sp-footer">
      <div className="sp-footer-inner">
        <div className="sp-footer-brand">
          <img src="/brand/studyportal.svg" alt="" />
          <span>StudyPortal</span>
        </div>
        <span className="sp-footer-credit">Made with ❤️ by SDSLabs</span>
        <div className="sp-footer-meta">
          <span>© {new Date().getFullYear()} StudyPortal</span>
        </div>
      </div>
    </footer>
  );
}
