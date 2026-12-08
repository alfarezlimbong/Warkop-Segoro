import { NavLink, useNavigate } from "react-router-dom";
import { getRole, logout } from "../services/auth";
import BottomNav from "./BottomNav";

function IconLogout() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

const MENU_PEMILIK = [
  { to: "/pos", label: "Kasir" },
  { to: "/dashboard", label: "Ringkasan" },
  { to: "/riwayat", label: "Orderan" },
  { to: "/stok", label: "Stok" },
  { to: "/omzet", label: "Omzet" },
  { to: "/stock-advisor", label: "Advisor" },
];

const MENU_KASIR = [{ to: "/pos", label: "Kasir" }];

export default function Layout({ title, subtitle, hero, leftSlot, children }) {
  const navigate = useNavigate();
  const role = getRole();
  const menu = role === "pemilik" ? MENU_PEMILIK : MENU_KASIR;

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <header className="sage-header">
        <div className="sage-header-inner">
          <div className="sage-topbar">
            <div className="sage-brand-wrap">
              {leftSlot}
              <span className="sage-brand">Warung Segoro 401</span>
              <span className="sage-role-chip">{role === "pemilik" ? "Pemilik" : "Kasir"}</span>
            </div>

            <nav className="desktop-nav" aria-label="Navigasi utama">
              {menu.map((m) => (
                <NavLink key={m.to} to={m.to} className="desktop-nav-link">
                  {m.label}
                </NavLink>
              ))}
            </nav>

            <button
              type="button"
              className="btn-logout-icon"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
            >
              <IconLogout />
              <span className="logout-text">Keluar</span>
            </button>
          </div>

          {hero ? (
            <div className="sage-hero-slot">{hero}</div>
          ) : (
            <div className="sage-page-heading">
              <h1>{title}</h1>
              {subtitle && <p className="sage-page-subtitle">{subtitle}</p>}
            </div>
          )}
        </div>
      </header>

      <main className="konten">{children}</main>

      <BottomNav />
    </div>
  );
}
