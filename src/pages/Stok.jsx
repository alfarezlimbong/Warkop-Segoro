import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { useToast } from "../components/toastContext";
import { ambilPesanError } from "../services/helpers";
import { createProduk, getProduk } from "../services/stok";
import { formatRupiah } from "../utils/format";

const KATEGORI_DEFAULT = [
  "Minuman Panas",
  "Minuman Dingin",
  "Mie Instan",
  "Nasi Segoro",
];
const SATUAN_DEFAULT = ["gelas", "porsi", "botol", "bungkus"];

function getKodeStatus(p) {
  if (p.current_stock === 0) return "kosong";
  if (p.current_stock < p.safety_stock) return "menipis";
  return "aman";
}

function statusStok(p) {
  const kode = getKodeStatus(p);
  if (kode === "kosong") return { teks: "Kosong", kelas: "badge badge-merah" };
  if (kode === "menipis") return { teks: "Menipis", kelas: "badge badge-kuning" };
  return { teks: "Aman", kelas: "badge badge-hijau" };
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

  // Modal Tambah Menu Baru (dipindahkan ke halaman Menu/Stok)
  const [menuModalBuka, setMenuModalBuka] = useState(false);
  const [menuNama, setMenuNama] = useState("");
  const [menuKategori, setMenuKategori] = useState("Minuman Panas");
  const [menuHarga, setMenuHarga] = useState("");
  const [menuStok, setMenuStok] = useState("20");
  const [menuStokAman, setMenuStokAman] = useState("10");
  const [menuSatuan, setMenuSatuan] = useState("gelas");
  const [menyimpanMenu, setMenyimpanMenu] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    getProduk()
      .then((data) => setProduk(data))
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  function pilihFilterStatus(nextStatus) {
    const target = statusFilter === nextStatus && nextStatus !== "semua" ? "semua" : nextStatus;
    setStatusFilter(target);
    if (target === "semua") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ status: target }, { replace: true });
    }
  }

  function bukaModalTambahMenu() {
    setMenuNama("");
    setMenuKategori("Minuman Panas");
    setMenuHarga("");
    setMenuStok("20");
    setMenuStokAman("10");
    setMenuSatuan("gelas");
    setMenuModalBuka(true);
  }

  async function handleTambahMenu(e) {
    e.preventDefault();
    setMenyimpanMenu(true);
    try {
      const baru = await createProduk({
        nama: menuNama,
        kategori: menuKategori,
        harga: Number(menuHarga),
        stok: Number(menuStok),
        stok_aman: Number(menuStokAman),
        satuan: menuSatuan,
      });
      setProduk((prev) => [...prev, baru]);
      setMenuModalBuka(false);
      showToast(`Menu "${baru.menu_name}" berhasil ditambahkan!`, "success");
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpanMenu(false);
    }
  }

  const kategoriTersedia = useMemo(
    () => [...new Set([...KATEGORI_DEFAULT, ...produk.map((p) => p.category).filter(Boolean)])],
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
        statusFilter === "semua" || getKodeStatus(p) === statusFilter;
      const cocokKategori =
        kategoriAktif === "Semua" || p.category === kategoriAktif;
      const cocokCari = !q || p.menu_name.toLowerCase().includes(q);
      return cocokStatus && cocokKategori && cocokCari;
    });
  }, [produk, statusFilter, kategoriAktif, cari]);

  const tombolTambahMenu = (
    <button type="button" onClick={bukaModalTambahMenu}>
      + Tambah Menu
    </button>
  );

  return (
    <Layout
      title="Daftar Menu & Stok"
      subtitle="Kelola menu warung dan tekan bubble status untuk memfilter persediaan"
      headerRight={tombolTambahMenu}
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

      <div className="form-baris">
        <input
          type="search"
          placeholder="Cari nama menu..."
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      </div>

      <div className="chip-bar">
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
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Stok</th>
                <th>Stok Aman</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {produkTersaring.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "24px 16px" }}>
                    <span className="catatan">
                      Tidak ada menu yang cocok dengan filter status/pencarian ini.
                    </span>
                  </td>
                </tr>
              ) : (
                produkTersaring.map((p) => {
                  const status = statusStok(p);
                  return (
                    <tr key={p.menu_id}>
                      <td style={{ fontWeight: 600 }}>{p.menu_name}</td>
                      <td className="catatan">{p.category}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(p.unit_price)}</td>
                      <td>
                        {p.current_stock} {p.unit}
                      </td>
                      <td>
                        {p.safety_stock} {p.unit}
                      </td>
                      <td>
                        <span className={status.kelas}>{status.teks}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL TAMBAH MENU BARU */}
      {menuModalBuka && (
        <div
          className="modal-backdrop"
          onClick={() => !menyimpanMenu && setMenuModalBuka(false)}
        >
          <form
            className="modal-card"
            onSubmit={handleTambahMenu}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Tambah Menu Baru</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Menu baru akan langsung muncul di halaman Kasir dan Daftar Menu.
            </p>

            <div className="login-field">
              <label htmlFor="tambah-menu-nama">Nama Menu</label>
              <input
                id="tambah-menu-nama"
                value={menuNama}
                onChange={(e) => setMenuNama(e.target.value)}
                placeholder="Contoh: Es Teh Tarik"
                required
                autoFocus
              />
            </div>

            <div className="modal-grid-2">
              <div className="login-field">
                <label htmlFor="tambah-menu-kategori">Kategori</label>
                <select
                  id="tambah-menu-kategori"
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
                <label htmlFor="tambah-menu-satuan">Satuan</label>
                <select
                  id="tambah-menu-satuan"
                  value={menuSatuan}
                  onChange={(e) => setMenuSatuan(e.target.value)}
                >
                  {SATUAN_DEFAULT.map((sat) => (
                    <option key={sat} value={sat}>
                      {sat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="tambah-menu-harga">Harga Jual (Rp)</label>
              <input
                id="tambah-menu-harga"
                type="number"
                min="0"
                step="500"
                value={menuHarga}
                onChange={(e) => setMenuHarga(e.target.value)}
                placeholder="Contoh: 7000"
                required
              />
            </div>

            <div className="modal-grid-2">
              <div className="login-field">
                <label htmlFor="tambah-menu-stok">Stok Awal</label>
                <input
                  id="tambah-menu-stok"
                  type="number"
                  min="0"
                  value={menuStok}
                  onChange={(e) => setMenuStok(e.target.value)}
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="tambah-menu-aman">Batas Stok Aman</label>
                <input
                  id="tambah-menu-aman"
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
                onClick={() => setMenuModalBuka(false)}
                disabled={menyimpanMenu}
              >
                Batal
              </button>
              <button type="submit" disabled={menyimpanMenu}>
                {menyimpanMenu ? "Menyimpan..." : "Simpan Menu"}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
