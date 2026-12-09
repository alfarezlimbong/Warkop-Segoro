import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import BottomNav from "../components/BottomNav";
import MenuIllustration from "../components/MenuIllustration";
import QrisDinamisModal from "../components/QrisDinamisModal";
import Skeleton from "../components/Skeleton";
import StrukModal from "../components/StrukModal";
import { useToast } from "../components/toastContext";
import { getProfile, getRole, logout, updateProfile } from "../services/auth";
import { getProduk } from "../services/stok";
import { createTransaksi } from "../services/transaksi";
import { ambilPesanError } from "../services/helpers";
import { formatRupiah } from "../utils/format";

const NOMINAL_CEPAT = [10000, 20000, 50000, 100000];

function getInisial(nama) {
  const parts = String(nama || "P").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function POS() {
  const [produk, setProduk] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [cari, setCari] = useState("");
  const [kategori, setKategori] = useState("Semua");
  const [modeTampilan, setModeTampilan] = useState("grid"); // "grid" | "list"
  const [keranjang, setKeranjang] = useState([]); // [{ menu_id, nama, harga, qty, unit }]

  // Sidebar khusus halaman Kasir: hanya Profil & Keluar (berlaku untuk pemilik & kasir)
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [profile, setProfile] = useState(null);
  const [editProfilBuka, setEditProfilBuka] = useState(false);
  const [namaProfilInput, setNamaProfilInput] = useState("");
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);

  const [cartMobileBuka, setCartMobileBuka] = useState(false);

  // Modal Pembayaran & QRIS Dinamis
  const [bayarModalBuka, setBayarModalBuka] = useState(false);
  const [qrisModalBuka, setQrisModalBuka] = useState(false);
  const [metodeBayar, setMetodeBayar] = useState("Tunai");
  const [uangBayar, setUangBayar] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  // Modal Struk setelah transaksi berhasil
  const [strukSelesai, setStrukSelesai] = useState(null);

  const navigate = useNavigate();
  const role = getRole();
  const { showToast } = useToast();

  async function muatProduk() {
    try {
      const data = await getProduk();
      setProduk(data);
      setError("");
    } catch (err) {
      setError(ambilPesanError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let aktif = true;
    Promise.all([
      getProduk(),
      getProfile().catch(() => ({
        nama: role === "pemilik" ? "Pemilik Segoro 401" : "Kasir Segoro 401",
        username: role || "kasir",
        role: role || "kasir",
      })),
    ])
      .then(([dataProduk, dataProfil]) => {
        if (!aktif) return;
        setProduk(dataProduk);
        setProfile(dataProfil);
        setNamaProfilInput(dataProfil?.nama || "");
        setError("");
      })
      .catch((err) => {
        if (!aktif) return;
        setError(ambilPesanError(err));
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });
    return () => {
      aktif = false;
    };
  }, [role]);

  const kategoriList = useMemo(
    () => ["Semua", ...new Set(produk.map((p) => p.category))],
    [produk]
  );

  const produkTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return produk.filter((p) => {
      const cocokKategori = kategori === "Semua" || p.category === kategori;
      const cocokCari = !q || p.menu_name.toLowerCase().includes(q);
      return cocokKategori && cocokCari;
    });
  }, [produk, kategori, cari]);

  const qtyMap = useMemo(() => {
    const m = {};
    keranjang.forEach((item) => {
      m[item.menu_id] = item.qty;
    });
    return m;
  }, [keranjang]);

  const totalItem = keranjang.reduce((sum, item) => sum + item.qty, 0);
  const totalHarga = keranjang.reduce((sum, item) => sum + item.qty * item.harga, 0);

  function tambahKeKeranjang(p) {
    if (p.current_stock <= 0) {
      showToast(`Stok ${p.menu_name} sedang kosong.`, "warning");
      return;
    }
    const existing = keranjang.find((item) => item.menu_id === p.menu_id);
    if (existing) {
      if (existing.qty >= p.current_stock) {
        showToast(`Stok ${p.menu_name} hanya tersisa ${p.current_stock} ${p.unit}.`, "warning");
        return;
      }
      setKeranjang((prev) =>
        prev.map((item) =>
          item.menu_id === p.menu_id ? { ...item, qty: item.qty + 1 } : item
        )
      );
    } else {
      setKeranjang((prev) => [
        ...prev,
        {
          menu_id: p.menu_id,
          nama: p.menu_name,
          harga: p.unit_price,
          qty: 1,
          unit: p.unit,
        },
      ]);
    }
  }

  function ubahQty(menuId, delta) {
    const produkAsli = produk.find((p) => p.menu_id === menuId);
    const target = keranjang.find((i) => i.menu_id === menuId);
    if (!target) return;

    const nextQty = target.qty + delta;
    if (nextQty <= 0) {
      setKeranjang((prev) => prev.filter((i) => i.menu_id !== menuId));
      return;
    }
    if (produkAsli && nextQty > produkAsli.current_stock) {
      showToast(
        `Stok ${produkAsli.menu_name} hanya tersisa ${produkAsli.current_stock} ${produkAsli.unit}.`,
        "warning"
      );
      return;
    }
    setKeranjang((prev) =>
      prev.map((i) => (i.menu_id === menuId ? { ...i, qty: nextQty } : i))
    );
  }

  function hapusItem(menuId) {
    setKeranjang((prev) => prev.filter((i) => i.menu_id !== menuId));
  }

  function kosongkanKeranjang() {
    if (keranjang.length === 0) return;
    setKeranjang([]);
    showToast("Keranjang dikosongkan.", "info");
  }

  function bukaModalBayar() {
    if (keranjang.length === 0) {
      showToast("Pilih menu terlebih dahulu.", "warning");
      return;
    }
    setMetodeBayar("Tunai");
    setUangBayar(String(totalHarga));
    setBayarModalBuka(true);
  }

  const nominalBayarNum = metodeBayar === "QRIS Dinamis" ? totalHarga : Number(uangBayar || 0);
  const kembalian = nominalBayarNum - totalHarga;
  const bayarValid =
    keranjang.length > 0 &&
    (metodeBayar === "QRIS Dinamis" || (Number.isFinite(nominalBayarNum) && nominalBayarNum >= totalHarga));

  async function simpanTransaksiBayar() {
    setMenyimpan(true);
    try {
      const trx = await createTransaksi({
        items: keranjang.map((item) => ({
          menu_id: item.menu_id,
          nama: item.nama,
          qty: item.qty,
          harga: item.harga,
        })),
        total: totalHarga,
        bayar: nominalBayarNum,
        kembalian: Math.max(0, kembalian),
        payment_method: metodeBayar,
      });

      setKeranjang([]);
      setBayarModalBuka(false);
      setQrisModalBuka(false);
      setCartMobileBuka(false);
      setStrukSelesai(trx);
      showToast("Transaksi berhasil disimpan!", "success");
      await muatProduk();
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpan(false);
    }
  }

  async function handleKonfirmasiBayar(e) {
    e.preventDefault();
    if (!bayarValid) {
      showToast("Nominal uang bayar masih kurang dari total pesanan.", "error");
      return;
    }

    // Jika metode QRIS Dinamis, munculkan tampilan QRIS Dinamis saat Konfirmasi Bayar ditekan
    if (metodeBayar === "QRIS Dinamis") {
      setBayarModalBuka(false);
      setQrisModalBuka(true);
      return;
    }

    await simpanTransaksiBayar();
  }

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

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const namaTampil =
    profile?.nama || (role === "pemilik" ? "Pemilik Segoro 401" : "Kasir Segoro 401");
  const usernameTampil = profile?.username || role || "pengguna";
  const labelRole = (profile?.role || role) === "pemilik" ? "Pemilik" : "Kasir";

  return (
    <div className="pos-shell">
      {/* PANEL KIRI: PILIH PRODUK */}
      <section className="pos-left">
        <header className="pos-topbar">
          <button
            type="button"
            className="pos-icon-btn"
            onClick={() => {
              setNamaProfilInput(namaTampil);
              setEditProfilBuka(false);
              setDrawerBuka(true);
            }}
            aria-label="Buka sidebar profil dan keluar"
            title="Profil & Keluar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <div className="pos-topbar-title">
            <h1>Pilih Produk</h1>
            <span>Warung Segoro 401</span>
          </div>

          <button
            type="button"
            className="pos-mobile-cart-btn"
            onClick={() => setCartMobileBuka(true)}
            aria-label="Buka keranjang pesanan"
          >
            <span>Keranjang</span>
            {totalItem > 0 && <span className="pos-cart-count">{totalItem}</span>}
          </button>
        </header>

        {/* BAR FILTER & PENCARIAN */}
        <div className="pos-filterbar">
          <div className="pos-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
            <input
              type="search"
              placeholder="Cari menu..."
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </div>

          <select
            className="pos-cat-select"
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            aria-label="Pilih kategori produk"
          >
            {kategoriList.map((k) => (
              <option key={k} value={k}>
                {k === "Semua" ? "Semua Produk" : k}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="pos-icon-btn"
            onClick={() => setModeTampilan((m) => (m === "grid" ? "list" : "grid"))}
            title={modeTampilan === "grid" ? "Ubah ke tampilan daftar" : "Ubah ke tampilan kotak"}
            aria-label="Ganti mode tampilan"
          >
            {modeTampilan === "grid" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" />
                <circle cx="4" cy="12" r="1" fill="currentColor" />
                <circle cx="4" cy="18" r="1" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            )}
          </button>
        </div>

        {/* CHIP KATEGORI CEPAT */}
        <div className="pos-cat-chips">
          {kategoriList.map((k) => (
            <button
              key={k}
              type="button"
              className={`chip ${kategori === k ? "active" : ""}`}
              onClick={() => setKategori(k)}
            >
              {k === "Semua" ? "Semua" : k}
            </button>
          ))}
        </div>

        {/* DAFTAR / GRID MENU */}
        <div className="pos-catalog-scroll">
          {loading && <Skeleton baris={6} />}
          {error && <p className="pesan-error">{error}</p>}

          {!loading && !error && produkTersaring.length === 0 && (
            <div className="kartu">
              <p className="catatan" style={{ margin: 0 }}>Menu tidak ditemukan.</p>
            </div>
          )}

          {!loading && !error && produkTersaring.length > 0 && (
            <div className={modeTampilan === "grid" ? "pos-grid" : "pos-list"}>
              {produkTersaring.map((p) => {
                const qtyDiKeranjang = qtyMap[p.menu_id] || 0;
                const habis = p.current_stock <= 0;
                const menipis = !habis && p.current_stock < p.safety_stock;

                return (
                  <button
                    key={p.menu_id}
                    type="button"
                    className={`pos-product-card ${modeTampilan === "list" ? "is-list" : ""} ${
                      habis ? "is-empty" : ""
                    } ${qtyDiKeranjang > 0 ? "is-selected" : ""}`}
                    onClick={() => tambahKeKeranjang(p)}
                  >
                    <div className="pos-card-media">
                      <MenuIllustration
                        menuId={p.menu_id}
                        category={p.category}
                        menuName={p.menu_name}
                      />
                      {qtyDiKeranjang > 0 && (
                        <span className="pos-qty-overlay">{qtyDiKeranjang}</span>
                      )}
                      <span
                        className={`pos-stock-pill ${
                          habis ? "pill-habis" : menipis ? "pill-tipis" : "pill-aman"
                        }`}
                      >
                        {habis ? "Kosong" : `Stok ${p.current_stock}`}
                      </span>
                    </div>

                    <div className="pos-card-info">
                      <span className="pos-card-name">{p.menu_name}</span>
                      <span className="pos-card-price">{formatRupiah(p.unit_price)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* FLOATING BAR MOBILE SAAT ADA ITEM */}
        {totalItem > 0 && (
          <div className="pos-mobile-bar">
            <button
              type="button"
              className="pos-mobile-bar-btn"
              onClick={() => setCartMobileBuka(true)}
            >
              <span>{totalItem} item dipilih</span>
              <strong>{formatRupiah(totalHarga)} →</strong>
            </button>
          </div>
        )}
      </section>

      {/* PANEL KANAN: DETAIL PENJUALAN */}
      <aside className={`pos-right ${cartMobileBuka ? "is-open" : ""}`}>
        <div className="pos-sales-header">
          <button
            type="button"
            className="pos-close-cart-mobile"
            onClick={() => setCartMobileBuka(false)}
            aria-label="Tutup keranjang"
          >
            ✕
          </button>
          <span className="pos-store-sub">Warung Segoro 401 · UMKM</span>
          <h2>Detail Penjualan</h2>
          <div className="pos-big-total">{formatRupiah(totalHarga)}</div>
        </div>

        <div className="pos-order-body">
          {keranjang.length === 0 ? (
            <div className="pos-empty-cart">
              <p>Belum ada pesanan.</p>
              <span>Ketuk gambar menu di sebelah kiri untuk menambahkan ke keranjang.</span>
            </div>
          ) : (
            <>
              <div className="pos-cart-list">
                {keranjang.map((item) => (
                  <div key={item.menu_id} className="pos-cart-item">
                    <div className="pos-cart-item-top">
                      <span className="pos-cart-item-name">{item.nama}</span>
                      <span className="pos-cart-item-sub">
                        {formatRupiah(item.qty * item.harga)}
                      </span>
                    </div>
                    <div className="pos-cart-item-bottom">
                      <span className="pos-cart-item-meta">
                        {item.qty} × {formatRupiah(item.harga)}
                      </span>
                      <div className="pos-qty-controls">
                        <button
                          type="button"
                          className="pos-qty-btn"
                          onClick={() => ubahQty(item.menu_id, -1)}
                          aria-label={`Kurangi ${item.nama}`}
                        >
                          −
                        </button>
                        <span className="pos-qty-num">{item.qty}</span>
                        <button
                          type="button"
                          className="pos-qty-btn"
                          onClick={() => ubahQty(item.menu_id, 1)}
                          aria-label={`Tambah ${item.nama}`}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="pos-qty-btn pos-qty-del"
                          onClick={() => hapusItem(item.menu_id)}
                          aria-label={`Hapus ${item.nama}`}
                          title="Hapus item"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pos-summary-row">
                <span>Subtotal ({totalItem} item)</span>
                <span>{formatRupiah(totalHarga)}</span>
              </div>
              <div className="pos-summary-row pos-summary-total">
                <span>Total</span>
                <span>{formatRupiah(totalHarga)}</span>
              </div>
            </>
          )}
        </div>

        <div className="pos-bottom-actions">
          <button
            type="button"
            className="pos-btn-clear"
            onClick={kosongkanKeranjang}
            disabled={keranjang.length === 0}
          >
            Hapus
          </button>
          <button
            type="button"
            className="pos-btn-pay"
            onClick={bukaModalBayar}
            disabled={keranjang.length === 0}
          >
            Bayar Sekarang
          </button>
        </div>
      </aside>

      {/* SIDEBAR KHUSUS KASIR: HANYA PROFIL DAN KELUAR */}
      {drawerBuka && (
        <div className="pos-drawer-backdrop" onClick={() => setDrawerBuka(false)}>
          <div className="pos-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="pos-drawer-head">
              <div>
                <strong>Akun Pengguna</strong>
                <span className="pos-drawer-role">Warung Kopi Segoro 401</span>
              </div>
              <button
                type="button"
                className="pos-icon-btn"
                onClick={() => setDrawerBuka(false)}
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
      )}

      {/* MODAL PEMBAYARAN */}
      {bayarModalBuka && (
        <div className="modal-backdrop" onClick={() => !menyimpan && setBayarModalBuka(false)}>
          <form
            className="modal-card pay-modal"
            onSubmit={handleKonfirmasiBayar}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pay-modal-head">
              <span>Total Tagihan</span>
              <strong>{formatRupiah(totalHarga)}</strong>
            </div>

            <div className="pay-method-group">
              <button
                type="button"
                className={`pay-method-btn ${metodeBayar === "Tunai" ? "active" : ""}`}
                onClick={() => setMetodeBayar("Tunai")}
              >
                Tunai
              </button>
              <button
                type="button"
                className={`pay-method-btn ${metodeBayar === "QRIS Dinamis" ? "active" : ""}`}
                onClick={() => setMetodeBayar("QRIS Dinamis")}
              >
                QRIS Dinamis
              </button>
            </div>

            {metodeBayar === "Tunai" ? (
              <div className="pay-cash-section">
                <label htmlFor="pos-uang-bayar">Uang Diterima (Rp)</label>
                <input
                  id="pos-uang-bayar"
                  type="number"
                  min={0}
                  step="500"
                  value={uangBayar}
                  onChange={(e) => setUangBayar(e.target.value)}
                  placeholder="Masukkan nominal uang"
                  autoFocus
                />

                <div className="pay-quick-grid">
                  <button
                    type="button"
                    className="btn-sand"
                    onClick={() => setUangBayar(String(totalHarga))}
                  >
                    Uang Pas
                  </button>
                  {NOMINAL_CEPAT.map((nom) => (
                    <button
                      key={nom}
                      type="button"
                      className="btn-ghost"
                      onClick={() => setUangBayar(String(nom))}
                    >
                      {formatRupiah(nom)}
                    </button>
                  ))}
                </div>

                <div className={`pay-change-box ${kembalian < 0 ? "is-short" : "is-ok"}`}>
                  <span>{kembalian < 0 ? "Uang Kurang" : "Kembalian"}</span>
                  <strong>{formatRupiah(Math.abs(kembalian))}</strong>
                </div>
              </div>
            ) : (
              <div className="pay-qris-box">
                <p style={{ margin: 0 }}>
                  Tekan <strong>Konfirmasi Bayar</strong> untuk memunculkan kode{" "}
                  <strong>QRIS Dinamis</strong> dengan nominal otomatis{" "}
                  <strong>{formatRupiah(totalHarga)}</strong>.
                </p>
              </div>
            )}

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setBayarModalBuka(false)}
                disabled={menyimpan}
              >
                Batal
              </button>
              <button type="submit" disabled={!bayarValid || menyimpan}>
                {menyimpan ? "Menyimpan..." : "Konfirmasi Bayar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL QRIS DINAMIS SAAT KONFIRMASI BAYAR DITEKAN */}
      {qrisModalBuka && (
        <QrisDinamisModal
          amount={totalHarga}
          menyimpan={menyimpan}
          onBack={() => {
            setQrisModalBuka(false);
            setBayarModalBuka(true);
          }}
          onConfirmPaid={simpanTransaksiBayar}
        />
      )}

      {/* MODAL STRUK TRANSAKSI SELESAI */}
      <StrukModal
        trx={strukSelesai}
        onClose={() => setStrukSelesai(null)}
        closeLabel="Transaksi Baru"
        closeFirst={false}
      />

      {/* NAVIGASI BAWAH SERAGAM DENGAN HALAMAN LAINNYA */}
      <BottomNav />
    </div>
  );
}
