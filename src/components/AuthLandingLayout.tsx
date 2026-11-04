import type { ReactNode } from "react";
import { AppearanceControl } from "./AppearanceControl";
import { AuthFeatureShowcase } from "./AuthFeatureShowcase";

export function AuthLandingLayout({ children, loading = false }: { children: ReactNode; loading?: boolean }) {
  return (
    <div className="sp-landing">
      <header className="sp-landing-header">
        <div className="sp-landing-wordmark">
          <img className="sp-landing-logo" src="/brand/studyportal.svg" alt="" />
          <span>StudyPortal</span>
        </div>
        <AppearanceControl />
      </header>
      <main className="sp-landing-main">
        <div className="sp-landing-intro">
          <h1>Less searching.<br /><span>More studying.</span></h1>
          <p className="sp-landing-description">Notes, past papers and books, organised by course.<br className="sp-landing-desktop-break" /> Your next study session starts here.</p>
        </div>
        <section className="sp-landing-signin" aria-label="Sign in to StudyPortal" aria-busy={loading}>
          {children}
          <p className="sp-landing-signin-note">Use your IITR Google account.</p>
        </section>
        <AuthFeatureShowcase />
      </main>
      <footer className="sp-landing-footer">
        <span>A shared shelf for every semester.</span>
        <a href="https://sdslabs.co" target="_blank" rel="noopener noreferrer">Made with <span className="sp-landing-heart">♥</span> by SDSLabs</a>
      </footer>
    </div>
  );
}
