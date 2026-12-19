import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { useToast } from "../components/toastContext";
import { ambilPesanError } from "../services/helpers";
import {
  createProduk,
  deleteProduk,
  getProduk,
  tambahStok,
  updateProduk,
} from "../services/stok";
import { formatRupiah } from "../utils/format";

const KATEGORI_DEFAULT = [
  "Minuman Panas",
  "Minuman Dingin",
  "Mie Instan",
  "Nasi Segoro",
];
const SATUAN_DEFAULT = ["gelas", "porsi", "botol", "bungkus", "cup", "piring"];
const PRESET_STOK_MASUK = [5, 10, 20, 50];

function getKodeStatus(stok, stokAman) {
  if (Number(stok) <= 0) return "kosong";
  if (Number(stok) < Number(stokAman)) return "menipis";
  return "aman";
}

function statusStok(p) {
  const kode = getKodeStatus(p.current_stock, p.safety_stock);
  if (kode === "kosong") return { kode, teks: "Kosong", kelas: "badge badge-merah" };
  if (kode === "menipis") return { kode, teks: "Menipis", kelas: "badge badge-kuning" };
  return { kode, teks: "Aman", kelas: "badge badge-hijau" };
}

function hitungPersenMeter(stok, stokAman) {
  const s = Math.max(0, Number(stok) || 0);
  if (s === 0) return 0;
  const patokanPenuh = Math.max(Number(stokAman) * 2.2, 20);
  return Math.min(100, Math.max(10, Math.round((s / patokanPenuh) * 100)));
}

function IconBoxPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 8l-9-5-9 5 9 5 9-5z" />
      <path d="M3 8v8l9 5 4-2.2" />
      <path d="M12 13v8" />
      <path d="M19 15v6M16 18h6" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export default function Stok() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status");

  const [produk, setProduk] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [cari, setCari] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [statusFilter, setStatusFilter] = useState(
    ["aman", "menipis", "kosong"].includes(initialStatus) ? initialStatus : "semua"
  );

  // 1. State Modal Tambah Stok Masuk
  const [stokModalBuka, setStokModalBuka] = useState(false);
  const [stokProdukId, setStokProdukId] = useState("");
  const [stokJumlahMasuk, setStokJumlahMasuk] = useState("10");
  const [menyimpanStok, setMenyimpanStok] = useState(false);

  // 2. State Modal Form Menu (Tambah Baru / Edit Menu)
  const [menuModalMode, setMenuModalMode] = useState(null); // null | "tambah" | "edit"
  const [targetEditId, setTargetEditId] = useState("");
  const [menuNama, setMenuNama] = useState("");
  const [menuKategori, setMenuKategori] = useState("Minuman Panas");
  const [menuHarga, setMenuHarga] = useState("");
  const [menuStok, setMenuStok] = useState("20");
  const [menuStokAman, setMenuStokAman] = useState("10");
  const [menuSatuan, setMenuSatuan] = useState("gelas");
  const [menyimpanMenu, setMenyimpanMenu] = useState(false);

  // 3. State Modal Konfirmasi Hapus Menu
  const [targetHapus, setTargetHapus] = useState(null);
  const [menghapusMenu, setMenghapusMenu] = useState(false);

  const { showToast } = useToast();

  async function muatUlangProduk() {
    const data = await getProduk();
    setProduk(data);
    return data;
  }

  useEffect(() => {
    getProduk()
      .then((data) => setProduk(data))
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  function pilihFilterStatus(nextStatus) {
    const target =
      statusFilter === nextStatus && nextStatus !== "semua" ? "semua" : nextStatus;
    setStatusFilter(target);
    if (target === "semua") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ status: target }, { replace: true });
    }
  }

  // Buka Modal Tambah Stok Masuk (bisa dari header atau langsung dari baris tabel)
  function bukaModalStokMasuk(preselectedMenuId = "") {
    let defaultId = preselectedMenuId;
    if (!defaultId && produk.length > 0) {
      const prioritas =
        produk.find((p) => p.current_stock === 0) ||
        produk.find((p) => p.current_stock < p.safety_stock) ||
        produk[0];
      defaultId = prioritas?.menu_id || "";
    }
    setStokProdukId(String(defaultId));
    setStokJumlahMasuk("10");
    setStokModalBuka(true);
  }

  async function handleSimpanStokMasuk(e) {
    e.preventDefault();
    const qty = Number(stokJumlahMasuk);
    if (!stokProdukId) {
      showToast("Pilih menu yang ingin ditambah stoknya.", "warning");
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      showToast("Jumlah stok masuk harus bilangan bulat lebih dari 0.", "warning");
      return;
    }

    setMenyimpanStok(true);
    try {
      const targetMenu = produk.find((p) => String(p.menu_id) === String(stokProdukId));
      await tambahStok(stokProdukId, qty);
      await muatUlangProduk();
      setStokModalBuka(false);
      showToast(
        `Stok "${targetMenu?.menu_name || "menu"}" berhasil ditambah +${qty} ${
          targetMenu?.unit || ""
        }.`.trim(),
        "success"
      );
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpanStok(false);
    }
  }

  // Buka Modal Tambah Menu Baru
  function bukaModalTambahMenu() {
    setTargetEditId("");
    setMenuNama("");
    setMenuKategori("Minuman Panas");
    setMenuHarga("");
    setMenuStok("20");
    setMenuStokAman("10");
    setMenuSatuan("gelas");
    setMenuModalMode("tambah");
  }

  // Buka Modal Edit Menu
  function bukaModalEditMenu(item) {
    setTargetEditId(String(item.menu_id));
    setMenuNama(item.menu_name);
    setMenuKategori(item.category || "Minuman Panas");
    setMenuHarga(String(item.unit_price ?? 0));
    setMenuStok(String(item.current_stock ?? 0));
    setMenuStokAman(String(item.safety_stock ?? 5));
    setMenuSatuan(item.unit || "gelas");
    setMenuModalMode("edit");
  }

  async function handleSubmitFormMenu(e) {
    e.preventDefault();
    const hargaNum = Number(menuHarga);
    if (!Number.isFinite(hargaNum) || hargaNum < 500) {
      showToast("Harga menu minimal Rp 500.", "warning");
      return;
    }
    setMenyimpanMenu(true);
    try {
      const payload = {
        nama: menuNama,
        kategori: menuKategori,
        harga: Number(menuHarga),
        stok: Number(menuStok),
        stok_aman: Number(menuStokAman),
        satuan: menuSatuan,
      };

      if (menuModalMode === "edit") {
        const diperbarui = await updateProduk(targetEditId, payload);
        setProduk((prev) =>
          prev.map((p) =>
            String(p.menu_id) === String(targetEditId) ? diperbarui : p
          )
        );
        setMenuModalMode(null);
        showToast(`Menu "${diperbarui.menu_name}" berhasil diperbarui.`, "success");
      } else {
        const baru = await createProduk(payload);
        setProduk((prev) => [...prev, baru]);
        setMenuModalMode(null);
        showToast(`Menu "${baru.menu_name}" berhasil ditambahkan!`, "success");
      }
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpanMenu(false);
    }
  }

  async function handleKonfirmasiHapusMenu() {
    if (!targetHapus) return;
    setMenghapusMenu(true);
    try {
      await deleteProduk(targetHapus.menu_id);
      setProduk((prev) =>
        prev.filter((p) => String(p.menu_id) !== String(targetHapus.menu_id))
      );
      showToast(`Menu "${targetHapus.menu_name}" berhasil dihapus.`, "success");
      setTargetHapus(null);
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenghapusMenu(false);
    }
  }

  const kategoriTersedia = useMemo(
    () => [
      ...new Set([
        ...KATEGORI_DEFAULT,
        ...produk.map((p) => p.category).filter(Boolean),
      ]),
    ],
    [produk]
  );

  const satuanTersedia = useMemo(
    () => [
      ...new Set([
        ...SATUAN_DEFAULT,
        ...produk.map((p) => p.unit).filter(Boolean),
      ]),
    ],
    [produk]
  );

  const kategoriList = useMemo(
    () => ["Semua", ...new Set(produk.map((p) => p.category).filter(Boolean))],
    [produk]
  );

  const jumlahKosong = produk.filter((p) => p.current_stock === 0).length;
  const jumlahMenipis = produk.filter(
    (p) => p.current_stock > 0 && p.current_stock < p.safety_stock
  ).length;
  const jumlahAman = Math.max(0, produk.length - jumlahKosong - jumlahMenipis);

  const produkTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return produk.filter((p) => {
      const cocokStatus =
        statusFilter === "semua" ||
        getKodeStatus(p.current_stock, p.safety_stock) === statusFilter;
      const cocokKategori =
        kategoriAktif === "Semua" || p.category === kategoriAktif;
      const cocokCari = !q || p.menu_name.toLowerCase().includes(q);
      return cocokStatus && cocokKategori && cocokCari;
    });
  }, [produk, statusFilter, kategoriAktif, cari]);

  const produkTerpilihStok = useMemo(
    () => produk.find((p) => String(p.menu_id) === String(stokProdukId)) || null,
    [produk, stokProdukId]
  );

  const qtyMasukValid =
    Number.isInteger(Number(stokJumlahMasuk)) && Number(stokJumlahMasuk) > 0
      ? Number(stokJumlahMasuk)
      : 0;

  const stokSetelahMasuk = produkTerpilihStok
    ? produkTerpilihStok.current_stock + qtyMasukValid
    : 0;

  const statusSetelahMasuk = produkTerpilihStok
    ? statusStok({
        current_stock: stokSetelahMasuk,
        safety_stock: produkTerpilihStok.safety_stock,
      })
    : null;

  const headerActions = (
    <div className="menu-header-actions">
      <button
        type="button"
        className="btn-tambah-menu"
        onClick={bukaModalTambahMenu}
      >
        <IconPlus />
        <span>Tambah Menu</span>
      </button>
    </div>
  );

  return (
    <Layout
      title="Daftar Menu & Stok"
      subtitle="Kelola menu warung, catat stok masuk, dan tekan bubble status untuk memfilter persediaan"
      headerRight={headerActions}
    >
      {!loading && !error && (
        <div className="stock-bubble-grid" role="group" aria-label="Filter status stok">
          <button
            type="button"
            className={`stock-filter-bubble is-neutral ${
              statusFilter === "semua" ? "is-active" : ""
            }`}
            onClick={() => pilihFilterStatus("semua")}
          >
            <span className="stock-bubble-label">Semua Menu</span>
            <strong className="stock-bubble-count">{produk.length}</strong>
            <small className="stock-bubble-hint">Tampilkan seluruh data</small>
          </button>

          <button
            type="button"
            className={`stock-filter-bubble is-aman ${
              statusFilter === "aman" ? "is-active" : ""
            }`}
            onClick={() => pilihFilterStatus("aman")}
          >
            <span className="stock-bubble-label">Aman</span>
            <strong className="stock-bubble-count">{jumlahAman}</strong>
            <small className="stock-bubble-hint">Stok ≥ batas aman</small>
          </button>

          <button
            type="button"
            className={`stock-filter-bubble is-menipis ${
              statusFilter === "menipis" ? "is-active" : ""
            }`}
            onClick={() => pilihFilterStatus("menipis")}
          >
            <span className="stock-bubble-label">Menipis</span>
            <strong className="stock-bubble-count">{jumlahMenipis}</strong>
            <small className="stock-bubble-hint">Di bawah stok aman</small>
          </button>

          <button
            type="button"
            className={`stock-filter-bubble is-kosong ${
              statusFilter === "kosong" ? "is-active" : ""
            }`}
            onClick={() => pilihFilterStatus("kosong")}
          >
            <span className="stock-bubble-label">Kosong</span>
            <strong className="stock-bubble-count">{jumlahKosong}</strong>
            <small className="stock-bubble-hint">Stok 0 (habis)</small>
          </button>
        </div>
      )}

      {/* TOOLBAR PENCARIAN & FILTER KATEGORI TERPADU */}
      <div className="menu-toolbar-card">
        <div className="menu-toolbar-top">
          <div className="menu-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
            <input
              type="search"
              placeholder="Cari nama menu..."
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </div>

          <div className="menu-count-summary">
            Menampilkan <strong>{produkTersaring.length}</strong> dari{" "}
            <strong>{produk.length}</strong> menu
          </div>
        </div>

        <div className="chip-bar" style={{ marginBottom: 0 }}>
          {kategoriList.map((kat) => (
            <button
              key={kat}
              type="button"
              className={`chip ${kategoriAktif === kat ? "active" : ""}`}
              onClick={() => setKategoriAktif(kat)}
            >
              {kat}
            </button>
          ))}
        </div>
      </div>

      {statusFilter !== "semua" && (
        <div className="active-filter-banner">
          <span>
            Filter aktif:{" "}
            <strong>
              Status{" "}
              {statusFilter === "aman"
                ? "Aman"
                : statusFilter === "menipis"
                ? "Menipis"
                : "Kosong"}
            </strong>{" "}
            ({produkTersaring.length} menu)
          </span>
          <button
            type="button"
            className="btn-ghost"
            style={{ minHeight: 32, padding: "4px 12px", fontSize: 12.5 }}
            onClick={() => pilihFilterStatus("semua")}
          >
            Reset Filter
          </button>
        </div>
      )}

      {loading && <Skeleton baris={5} />}
      {error && <p className="pesan-error">{error}</p>}

      {!loading && !error && (
        <div className="table-wrap menu-table-wrap">
          <table className="menu-table">
            <thead>
              <tr>
                <th>Menu</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Persediaan</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {produkTersaring.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "28px 16px" }}>
                    <span className="catatan">
                      Tidak ada menu yang cocok dengan filter status/pencarian ini.
                    </span>
                  </td>
                </tr>
              ) : (
                produkTersaring.map((p) => {
                  const status = statusStok(p);
                  const meterPct = hitungPersenMeter(p.current_stock, p.safety_stock);
                  return (
                    <tr key={p.menu_id}>
                      <td>
                        <div className="menu-name-cell">
                          <span className="menu-name-title">{p.menu_name}</span>
                          <span className="menu-unit-sub">Satuan: {p.unit}</span>
                        </div>
                      </td>
                      <td>
                        <span className="menu-cat-pill">{p.category}</span>
                      </td>
                      <td className="menu-price-cell">
                        {formatRupiah(p.unit_price)}
                      </td>
                      <td>
                        <div className="menu-stock-cell">
                          <div className="menu-stock-numbers">
                            <strong>
                              {p.current_stock} {p.unit}
                            </strong>
                            <span>Aman ≥ {p.safety_stock}</span>
                          </div>
                          <div className="menu-stock-track" aria-hidden="true">
                            <div
                              className={`menu-stock-fill is-${status.kode}`}
                              style={{ width: `${meterPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={status.kelas}>{status.teks}</span>
                      </td>
                      <td>
                        <div className="menu-row-actions">
                          <button
                            type="button"
                            className="btn-row-action is-stok"
                            onClick={() => bukaModalStokMasuk(p.menu_id)}
                            title={`Tambah stok masuk untuk ${p.menu_name}`}
                          >
                            <IconPlus />
                            <span>Stok</span>
                          </button>
                          <button
                            type="button"
                            className="btn-row-action is-edit"
                            onClick={() => bukaModalEditMenu(p)}
                            title={`Edit menu ${p.menu_name}`}
                          >
                            <IconEdit />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn-row-action is-hapus"
                            onClick={() => setTargetHapus(p)}
                            title={`Hapus menu ${p.menu_name}`}
                          >
                            <IconTrash />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL 1: TAMBAH STOK MASUK */}
      {stokModalBuka && (
        <div
          className="modal-backdrop"
          onClick={() => !menyimpanStok && setStokModalBuka(false)}
        >
          <form
            className="modal-card"
            onSubmit={handleSimpanStokMasuk}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head-clean">
              <div className="modal-head-icon is-sage">
                <IconBoxPlus />
              </div>
              <div>
                <h3>Tambah Stok Masuk</h3>
                <p className="catatan" style={{ margin: 0 }}>
                  Catat penambahan persediaan bahan/menu yang baru datang.
                </p>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="stok-masuk-menu">Pilih Menu</label>
              <select
                id="stok-masuk-menu"
                value={stokProdukId}
                onChange={(e) => setStokProdukId(e.target.value)}
                required
              >
                <option value="">-- Pilih menu --</option>
                {produk.map((p) => {
                  const st = statusStok(p);
                  return (
                    <option key={p.menu_id} value={p.menu_id}>
                      {p.menu_name} — sisa {p.current_stock} {p.unit} ({st.teks})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="login-field">
              <label htmlFor="stok-masuk-jumlah">
                Jumlah Masuk ({produkTerpilihStok?.unit || "unit"})
              </label>
              <input
                id="stok-masuk-jumlah"
                type="number"
                min="1"
                step="1"
                value={stokJumlahMasuk}
                onChange={(e) => setStokJumlahMasuk(e.target.value)}
                placeholder="Masukkan jumlah stok masuk"
                required
                autoFocus
              />
              <div className="stok-preset-row">
                {PRESET_STOK_MASUK.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`stok-preset-chip ${
                      Number(stokJumlahMasuk) === n ? "is-selected" : ""
                    }`}
                    onClick={() => setStokJumlahMasuk(String(n))}
                  >
                    +{n}
                  </button>
                ))}
              </div>
            </div>

            {produkTerpilihStok && (
              <div className="stok-preview-card">
                <div className="stok-preview-col">
                  <span>Stok Saat Ini</span>
                  <strong>
                    {produkTerpilihStok.current_stock} {produkTerpilihStok.unit}
                  </strong>
                </div>
                <div className="stok-preview-arrow" aria-hidden="true">
                  →
                </div>
                <div className="stok-preview-col is-target">
                  <span>Setelah Ditambah</span>
                  <strong>
                    {stokSetelahMasuk} {produkTerpilihStok.unit}
                  </strong>
                </div>
                {statusSetelahMasuk && (
                  <span className={statusSetelahMasuk.kelas}>
                    {statusSetelahMasuk.teks}
                  </span>
                )}
              </div>
            )}

            <div className="struk-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setStokModalBuka(false)}
                disabled={menyimpanStok}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={menyimpanStok || !stokProdukId || qtyMasukValid <= 0}
              >
                {menyimpanStok ? "Menyimpan..." : "+ Simpan Stok Masuk"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: TAMBAH MENU BARU / EDIT MENU */}
      {menuModalMode && (
        <div
          className="modal-backdrop"
          onClick={() => !menyimpanMenu && setMenuModalMode(null)}
        >
          <form
            className="modal-card"
            onSubmit={handleSubmitFormMenu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head-clean">
              <div className="modal-head-icon is-sage">
                {menuModalMode === "edit" ? <IconEdit /> : <IconPlus />}
              </div>
              <div>
                <h3>
                  {menuModalMode === "edit" ? "Edit Data Menu" : "Tambah Menu Baru"}
                </h3>
                <p className="catatan" style={{ margin: 0 }}>
                  {menuModalMode === "edit"
                    ? "Perbarui nama, kategori, harga jual, atau batas stok aman."
                    : "Menu baru langsung tampil di halaman Kasir dan Daftar Menu."}
                </p>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="form-menu-nama">Nama Menu</label>
              <input
                id="form-menu-nama"
                value={menuNama}
                onChange={(e) => setMenuNama(e.target.value)}
                placeholder="Contoh: Es Teh Tarik"
                required
                autoFocus
              />
            </div>

            <div className="modal-grid-2">
              <div className="login-field">
                <label htmlFor="form-menu-kategori">Kategori</label>
                <select
                  id="form-menu-kategori"
                  value={menuKategori}
                  onChange={(e) => setMenuKategori(e.target.value)}
                >
                  {kategoriTersedia.map((kat) => (
                    <option key={kat} value={kat}>
                      {kat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="login-field">
                <label htmlFor="form-menu-satuan">Satuan</label>
                <select
                  id="form-menu-satuan"
                  value={menuSatuan}
                  onChange={(e) => setMenuSatuan(e.target.value)}
                >
                  {satuanTersedia.map((sat) => (
                    <option key={sat} value={sat}>
                      {sat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="form-menu-harga">Harga Jual (Rp)</label>
              <input
                id="form-menu-harga"
                type="number"
                min="500"
                step="500"
                value={menuHarga}
                onChange={(e) => setMenuHarga(e.target.value)}
                placeholder="Minimal 500 (contoh: 7000)"
                required
              />
            </div>

            <div className="modal-grid-2">
              <div className="login-field">
                <label htmlFor="form-menu-stok">
                  {menuModalMode === "edit" ? "Stok Saat Ini" : "Stok Awal"}
                </label>
                <input
                  id="form-menu-stok"
                  type="number"
                  min="0"
                  value={menuStok}
                  onChange={(e) => setMenuStok(e.target.value)}
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="form-menu-aman">Batas Stok Aman</label>
                <input
                  id="form-menu-aman"
                  type="number"
                  min="0"
                  value={menuStokAman}
                  onChange={(e) => setMenuStokAman(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setMenuModalMode(null)}
                disabled={menyimpanMenu}
              >
                Batal
              </button>
              <button type="submit" disabled={menyimpanMenu}>
                {menyimpanMenu
                  ? "Menyimpan..."
                  : menuModalMode === "edit"
                  ? "Simpan Perubahan"
                  : "Simpan Menu"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: KONFIRMASI HAPUS MENU */}
      {targetHapus && (
        <div
          className="modal-backdrop"
          onClick={() => !menghapusMenu && setTargetHapus(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-clean">
              <div className="modal-head-icon is-danger">
                <IconTrash />
              </div>
              <div>
                <h3>Hapus Menu?</h3>
                <p className="catatan" style={{ margin: 0 }}>
                  Menu yang dihapus tidak lagi tampil di Kasir maupun laporan stok.
                </p>
              </div>
            </div>

            <div className="delete-menu-summary">
              <strong>{targetHapus.menu_name}</strong>
              <span>
                {targetHapus.category} · {formatRupiah(targetHapus.unit_price)} · Sisa
                stok {targetHapus.current_stock} {targetHapus.unit}
              </span>
            </div>

            <div className="struk-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setTargetHapus(null)}
                disabled={menghapusMenu}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleKonfirmasiHapusMenu}
                disabled={menghapusMenu}
              >
                {menghapusMenu ? "Menghapus..." : "Ya, Hapus Menu"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
