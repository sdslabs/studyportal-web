import { displayName } from "../../utils/displayName";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "../../store/store";
import { useUIHost } from "../uiHost";
import { useAuth } from "../../auth/AuthContext";

export function AccountMenu({ showLabels }: { showLabels: boolean }) {
  const store = useStore();
  const uiHost = useUIHost();
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [position, setPosition] = useState({ top: 0, left: 12, width: 204 });

  // The avatar needs the signed-in user; fetch once if not loaded yet.
  useEffect(() => {
    if (store.user.status === "initial") void store.getCurrentUser();
  }, [store.user.status, store]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !anchorRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setMenuOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const user = store.user.status === "loaded" ? store.user.data : null;
  const name = user ? displayName(user.name) : "Account";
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

  const [avatarFailed, setAvatarFailed] = useState(false);


  useLayoutEffect(() => {
    if (!menuOpen) return;
    const place = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const sidebarWidth = anchorRef.current?.getBoundingClientRect().width ?? 228;
      // When the sidebar is open, contain the popup within the sidebar width.
      const width = showLabels
        ? Math.min(rect.width > 0 ? rect.width : sidebarWidth - 24, sidebarWidth - 16)
        : Math.min(220, window.innerWidth - 24);
      const height = menuRef.current?.offsetHeight || 170;
      setPosition({
        width,
        left: showLabels ? rect.left : Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: Math.max(12, Math.min(rect.top - height - 8, window.innerHeight - height - 12)),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [menuOpen, showLabels]);

  return (
    <div className="sp-sidebar-account" ref={anchorRef}>
      <button ref={triggerRef} type="button" className="sp-sidebar-account-trigger"
        onClick={() => setMenuOpen(open => !open)} aria-haspopup="menu" aria-expanded={menuOpen}
        aria-controls={menuOpen ? id : undefined} aria-label="Account menu" title={showLabels ? undefined : name}>
        <span className={`sp-avatar-btn${menuOpen ? " open" : ""}`}>
          {user?.avatar && !avatarFailed ? (
            <img src={user.avatar} alt="" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
          ) : <span className="sp-avatar-fallback">{initial || "S"}</span>}
        </span>
        {showLabels && <>
          <span className="sp-sidebar-account-name">{name}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 14 6-6 6 6" /></svg>
        </>}
      </button>
      {menuOpen && createPortal(
        <div ref={menuRef} id={id} style={position} className="sp-account-menu sp-sidebar-account-menu" role="menu" aria-label="Account">
          {user != null ? (
            <div className="sp-account-head">
              <span className="name">{name}</span>
              <span className="email">{user.email}</span>
            </div>
          ) : (
            <div className="sp-account-head">
              <span className="email">Loading account…</span>
            </div>
          )}
          <div className="sp-account-sep" />
          {menuItem("Log out", "/svgs/logout.svg", () => {
            setMenuOpen(false);
            uiHost.showLogoutDialog(logout);
          })}
        </div>, document.body,
      )}
    </div>
  );
}
