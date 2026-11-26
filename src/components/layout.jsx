import { NavLink, useNavigate } from "react-router-dom";
import { getRole, logout } from "../services/auth";

const MENU_PEMILIK = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/omzet", label: "Omzet" },
  { to: "/stock-advisor", label: "Stock Advisor" },
  { to: "/stok", label: "Stok" },
  { to: "/riwayat", label: "Riwayat" },
  { to: "/POS", label: "Kasir" },
];
const MENU_KASIR = [{ to: "/POS", label: "Kasir" }];

export default function Layout({ title, children }) {
  const navigate = useNavigate();
  const menu = getRole() === "pemilik" ? MENU_PEMILIK : MENU_KASIR;

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <nav className="navbar">
        {menu.map((m) => (
          <NavLink key={m.to} to={m.to}>{m.label}</NavLink>
        ))}
        <button onClick={handleLogout}>Keluar</button>
      </nav>
      <main className="konten">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}