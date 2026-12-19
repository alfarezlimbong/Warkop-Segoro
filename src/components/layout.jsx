import { useState } from "react";
import { getRole } from "../services/auth";
import BottomNav from "./BottomNav";
import ProfileSidebar, { HamburgerButton } from "./ProfileSidebar";

function CoffeeBrandIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
      <line x1="6" y1="2" x2="6" y2="4" />
      <line x1="10" y1="2" x2="10" y2="4" />
      <line x1="14" y1="2" x2="14" y2="4" />
    </svg>
  );
}

export default function Layout({ title, subtitle, headerRight, children }) {
  const role = getRole();
  const [sidebarBuka, setSidebarBuka] = useState(false);

  return (
    <div className="app-shell">
      <header className="compact-header">
        <div className="compact-header-inner">
          <div className="compact-brand-group">
            <HamburgerButton onClick={() => setSidebarBuka(true)} />
            <div className="compact-brand-logo" aria-hidden="true">
              <CoffeeBrandIcon />
            </div>
            <div className="compact-brand-meta">
              <div className="compact-brand-row">
                <span className="compact-brand-name">Warung Segoro 401</span>
                <span className="compact-role-pill">
                  {role === "pemilik" ? "Pemilik" : "Kasir"}
                </span>
              </div>
              <p className="compact-brand-sub">Kasir Pintar &amp; Analitik UMKM</p>
            </div>
          </div>
        </div>
      </header>

      <main className="konten">
        {(title || subtitle || headerRight) && (
          <div className="page-heading-bar">
            <div className="page-heading-text">
              {title && <h1 className="page-heading-title">{title}</h1>}
              {subtitle && <p className="page-heading-sub">{subtitle}</p>}
            </div>
            {headerRight && <div className="page-heading-right">{headerRight}</div>}
          </div>
        )}
        {children}
      </main>

      <ProfileSidebar open={sidebarBuka} onClose={() => setSidebarBuka(false)} />

      <BottomNav />
    </div>
  );
}
