import { NavLink } from "react-router-dom";
import { getRole } from "../services/auth";

function IconPos() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M7 20h10M12 16v4" />
    </svg>
  );
}

function IconMenuBox() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 8l-9-5-9 5 9 5 9-5z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </svg>
  );
}

function IconReceipt() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  );
}

function IconHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}

function IconSparkle() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" />
    </svg>
  );
}

// Urutan navigasi: Kasir, Menu, Orderan, Ringkasan, Omzet, Advisor
const MENU_PEMILIK = [
  { to: "/pos", label: "Kasir", icon: IconPos },
  { to: "/stok", label: "Menu", icon: IconMenuBox },
  { to: "/riwayat", label: "Orderan", icon: IconReceipt },
  { to: "/dashboard", label: "Ringkasan", icon: IconHome },
  { to: "/omzet", label: "Omzet", icon: IconChart },
  { to: "/stock-advisor", label: "Advisor", icon: IconSparkle },
];

const MENU_KASIR = [
  { to: "/pos", label: "Kasir", icon: IconPos },
  { to: "/riwayat", label: "Orderan", icon: IconReceipt },
];

export default function BottomNav() {
  const role = getRole();
  const menu = role === "pemilik" ? MENU_PEMILIK : MENU_KASIR;

  return (
    <nav className="bottom-nav bottom-nav-always" aria-label="Navigasi bawah">
      {menu.map((m) => {
        const Icon = m.icon;
        return (
          <NavLink key={m.to} to={m.to} className="bottom-nav-item">
            <span className="bottom-nav-icon">
              <Icon />
            </span>
            <span className="bottom-nav-label">{m.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
