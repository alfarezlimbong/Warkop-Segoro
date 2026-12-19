import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_MOCK } from "../config";
import {
  getProfile,
  getRole,
  logout,
  MOCK_OWNER_PIN,
  updateProfile,
} from "../services/auth";
import { ambilPesanError } from "../services/helpers";
import { resetTransaksi } from "../services/transaksi";
import { useToast } from "./toastContext";

function getInisial(nama) {
  const parts = String(nama || "P").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function HamburgerButton({ onClick }) {
  return (
    <button
      type="button"
      className="pos-icon-btn"
      onClick={onClick}
      aria-label="Buka sidebar profil dan keluar"
      title="Profil & Keluar"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
  );
}

export default function ProfileSidebar({ open, onClose }) {
  const role = getRole();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [editProfilBuka, setEditProfilBuka] = useState(false);
  const [namaProfilInput, setNamaProfilInput] = useState("");
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);

  // Modal Reset Histori dengan PIN Pemilik
  const [resetModalBuka, setResetModalBuka] = useState(false);
  const [pinReset, setPinReset] = useState("");
  const [mereset, setMereset] = useState(false);
  const [errorReset, setErrorReset] = useState("");

  const namaTampil =
    profile?.nama ||
    (role === "pemilik" ? "Pemilik Segoro 401" : "Kasir Segoro 401");
  const usernameTampil = profile?.username || role || "pengguna";
  const labelRole = (profile?.role || role) === "pemilik" ? "Pemilik" : "Kasir";

  useEffect(() => {
    if (!open) return;

    let aktif = true;
    getProfile()
      .then((data) => {
        if (!aktif || !data) return;
        setProfile(data);
        setNamaProfilInput(data.nama || "");
      })
      .catch(() => {});

    return () => {
      aktif = false;
    };
  }, [open]);

  async function handleSimpanProfil(e) {
    e.preventDefault();
    setMenyimpanProfil(true);
    try {
      const updated = await updateProfile({ nama: namaProfilInput });
      setProfile(updated);
      setEditProfilBuka(false);
      showToast("Profil berhasil diperbarui.", "success");
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpanProfil(false);
    }
  }

  async function handleResetHistori(e) {
    e.preventDefault();
    setErrorReset("");
    setMereset(true);
    try {
      await resetTransaksi(pinReset);
      setResetModalBuka(false);
      setPinReset("");
      showToast("Seluruh histori transaksi berhasil direset.", "success");
      window.dispatchEvent(new CustomEvent("segoro:transaksi-reset"));
      setEditProfilBuka(false);
      onClose();
    } catch (err) {
      const msg = ambilPesanError(err);
      setErrorReset(msg);
      showToast(msg, "error");
    } finally {
      setMereset(false);
    }
  }

  function handleClose() {
    if (mereset) return;
    setEditProfilBuka(false);
    setResetModalBuka(false);
    onClose();
  }

  function handleLogout() {
    logout();
    handleClose();
    navigate("/login");
  }

  if (!open) return null;

  return (
    <>
      <div className="pos-drawer-backdrop" onClick={handleClose}>
        <div className="pos-drawer" onClick={(e) => e.stopPropagation()}>
          <div className="pos-drawer-head">
            <div>
              <strong>Akun Pengguna</strong>
              <span className="pos-drawer-role">Warung Kopi Segoro 401</span>
            </div>
            <button
              type="button"
              className="pos-icon-btn"
              onClick={handleClose}
              aria-label="Tutup sidebar"
            >
              ✕
            </button>
          </div>

          <div className="sidebar-profile-body">
            <div className="sidebar-profile-card">
              <div className="sidebar-avatar">{getInisial(namaTampil)}</div>
              <div className="sidebar-profile-meta">
                <strong className="sidebar-profile-name">{namaTampil}</strong>
                <span className="sidebar-profile-user">@{usernameTampil}</span>
                <span className="sidebar-role-badge">{labelRole}</span>
              </div>
            </div>

            {!editProfilBuka ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ width: "100%" }}
                onClick={() => {
                  setNamaProfilInput(namaTampil);
                  setEditProfilBuka(true);
                }}
              >
                Ubah Nama Profil
              </button>
            ) : (
              <form className="sidebar-profile-form" onSubmit={handleSimpanProfil}>
                <div className="login-field" style={{ marginBottom: 10 }}>
                  <label htmlFor="sidebar-nama-profil">Nama Tampilan</label>
                  <input
                    id="sidebar-nama-profil"
                    value={namaProfilInput}
                    onChange={(e) => setNamaProfilInput(e.target.value)}
                    placeholder="Masukkan nama tampilan"
                    required
                    autoFocus
                  />
                </div>
                <div className="struk-actions" style={{ marginTop: 0 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setEditProfilBuka(false)}
                    disabled={menyimpanProfil}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={menyimpanProfil || !namaProfilInput.trim()}
                  >
                    {menyimpanProfil ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            )}

            {role === "pemilik" && (
              <button
                type="button"
                className="btn-danger-outline"
                style={{ width: "100%", marginTop: 10 }}
                onClick={() => {
                  setPinReset("");
                  setErrorReset("");
                  setResetModalBuka(true);
                }}
              >
                Reset Histori (PIN)
              </button>
            )}
          </div>

          <div className="pos-drawer-foot">
            <button
              type="button"
              className="btn-danger-outline sidebar-logout-btn"
              onClick={handleLogout}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ width: 18, height: 18 }}
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL KONFIRMASI RESET HISTORI DENGAN PIN */}
      {resetModalBuka && (
        <div
          className="modal-backdrop"
          onClick={() => !mereset && setResetModalBuka(false)}
        >
          <form
            className="modal-card"
            onSubmit={handleResetHistori}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Reset Histori Transaksi</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Tindakan ini akan menghapus seluruh daftar riwayat transaksi. Masukkan{" "}
              <strong>PIN Pemilik</strong> untuk melanjutkan.
            </p>

            <div className="login-field">
              <label htmlFor="pin-reset-histori">PIN Pemilik</label>
              <input
                id="pin-reset-histori"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="Masukkan PIN 6 digit"
                value={pinReset}
                onChange={(e) => {
                  setPinReset(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrorReset("");
                }}
                autoFocus
                required
                style={{
                  textAlign: "center",
                  letterSpacing: "0.25em",
                  fontWeight: 700,
                }}
              />
            </div>

            {errorReset && <p className="pesan-error">{errorReset}</p>}

            {USE_MOCK && (
              <div
                className="login-demo-hint"
                style={{ marginTop: 0, marginBottom: 14 }}
              >
                Mode simulasi — PIN Pemilik: <strong>{MOCK_OWNER_PIN}</strong>
              </div>
            )}

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setResetModalBuka(false)}
                disabled={mereset}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn-danger"
                disabled={mereset || pinReset.length === 0}
              >
                {mereset ? "Mereset..." : "Ya, Reset Histori"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
