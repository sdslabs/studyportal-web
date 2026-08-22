/// The site header: brand, global search, contribute action and the account
/// menu — the studocu-style web chrome this port grew into.
import { useEffect, useRef, useState } from "react";
import { useStore } from "../../store/store";
import { useDestinationNav } from "../../navigation/StudyPortalMain";
import { useUIHost } from "../uiHost";
import { useAuth } from "../../auth/AuthContext";
import { GlobalSearch } from "./GlobalSearch";

export function TopBar() {
  const store = useStore();
  const nav = useDestinationNav();
  const uiHost = useUIHost();
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // The avatar needs the signed-in user; fetch once if not loaded yet.
  useEffect(() => {
    if (store.user.status === "initial") void store.getCurrentUser();
  }, [store.user.status, store]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const user = store.user.status === "loaded" ? store.user.data : null;
  const initial = user != null ? user.name.trim().charAt(0).toUpperCase() : "";

  function menuItem(label: string, icon: string, onTap: () => void) {
    return (
      <button
        className="sp-account-item"
        onClick={() => {
          setMenuOpen(false);
          onTap();
        }}
      >
        <img src={icon} alt="" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <header className="sp-topbar">
      <button
        className="sp-brand"
        onClick={() => nav.push({ type: "home" })}
        aria-label="StudyPortal home"
      >
        <img src="/svgs/logo.png" alt="" />
        <span>StudyPortal</span>
      </button>

      <div className="sp-topbar-search">
        <GlobalSearch />
      </div>

      <div className="sp-topbar-actions">
        <button className="sp-btn-primary sp-topbar-upload" onClick={() => nav.push({ type: "upload" })}>
          <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z" />
          </svg>
          <span>Upload</span>
        </button>

        <div className="sp-account" ref={menuRef}>
          <button
            className={`sp-avatar-btn${menuOpen ? " open" : ""}`}
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
          >
            {user != null && user.avatar !== "" ? (
              <img src={user.avatar} alt="" />
            ) : (
              <span className="sp-avatar-fallback">{initial || "S"}</span>
            )}
          </button>
          {menuOpen && (
            <div className="sp-account-menu" role="menu">
              {user != null ? (
                <div className="sp-account-head">
                  <span className="name">{user.name}</span>
                  <span className="email">{user.email}</span>
                </div>
              ) : (
                <div className="sp-account-head">
                  <span className="email">Loading account…</span>
                </div>
              )}
              <div className="sp-account-sep" />
              {menuItem("Upload files", "/svgs/upload.svg", () =>
                nav.push({ type: "upload" }),
              )}
              {menuItem("Request files", "/svgs/request.svg", () =>
                nav.push({ type: "request" }),
              )}
              {menuItem("Activity", "/svgs/activity.svg", () =>
                nav.push({ type: "activity" }),
              )}
              <div className="sp-account-sep" />
              {menuItem("Log out", "/svgs/logout.svg", () => {
                setMenuOpen(false);
                uiHost.showLogoutDialog(logout);
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
