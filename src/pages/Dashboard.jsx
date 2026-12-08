import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../components/layout.jsx";
import Skeleton from "../components/Skeleton.jsx";
import SimulasiBadge from "../components/SimulasiBadge.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import { useToast } from "../components/toastContext.js";
import { getProfile, logout, updateProfile } from "../services/auth.js";
import { getTransaksi, getOmzet, getAnalitik } from "../services/transaksi.js";
import { createProduk, getProduk } from "../services/stok.js";
import { DS_INSIGHT_REFERENCE } from "../data/dsInsight.js";
import { ambilPesanError } from "../services/helpers.js";
import { formatRupiah, formatTanggal } from "../utils/format.js";

const KATEGORI_DEFAULT = ["Minuman Panas", "Minuman Dingin", "Mie Instan", "Nasi Segoro"];
const SATUAN_DEFAULT = ["gelas", "porsi", "botol", "bungkus"];

const DRAWER_MENU_PEMILIK = [
  { to: "/pos", label: "Kasir (POS)" },
  { to: "/dashboard", label: "Ringkasan" },
  { to: "/riwayat", label: "Orderan & Riwayat" },
  { to: "/stok", label: "Manajemen Stok" },
  { to: "/omzet", label: "Laporan Omzet" },
  { to: "/stock-advisor", label: "Smart Stock Advisor" },
];

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.77 21.77 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c7 0 11 7 11 7a21.77 21.77 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

// Menghitung total qty terjual per menu, urut dari terbanyak (opsional filter kategori)
function hitungPerMenu(transaksi, kategoriFilter = "Semua", kategoriByName = null) {
  const hasil = {};
  transaksi.forEach((trx) => {
    trx.items.forEach((item) => {
      if (kategoriFilter !== "Semua" && kategoriByName) {
        const kat = kategoriByName.get(String(item.nama || "").trim().toLowerCase()) || "Lainnya";
        if (kat !== kategoriFilter) return;
      }
      hasil[item.nama] = (hasil[item.nama] || 0) + item.qty;
    });
  });
  return Object.entries(hasil)
    .map(([nama, qty]) => ({ nama, qty }))
    .sort((a, b) => b.qty - a.qty);
}

function getInisial(nama) {
  const parts = String(nama || "P").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// Parameter warna risiko stok berdasarkan jumlah menu bermasalah
function getKelasMenipis(jumlah) {
  if (jumlah >= 5) return { kelas: "kartu-status-tinggi", label: "Perlu Restok (≥5)" };
  if (jumlah >= 1) return { kelas: "kartu-status-waspada", label: "Waspada (1–4)" };
  return { kelas: "", label: "Aman (0)" };
}

function getKelasHabis(jumlah) {
  if (jumlah >= 3) return { kelas: "kartu-status-kritis", label: "Kritis (≥3)" };
  if (jumlah >= 1) return { kelas: "kartu-status-bahaya", label: "Bahaya (1–2)" };
  return { kelas: "", label: "Aman (0)" };
}

export default function Dashboard() {
  const [transaksi, setTransaksi] = useState([]);
  const [omzetHarian, setOmzetHarian] = useState(null);
  const [omzetBulanan, setOmzetBulanan] = useState(null);
  const [produk, setProduk] = useState([]);
  const [analitik, setAnalitik] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tampilBulanan, setTampilBulanan] = useState(true);
  const [filterPeriodeMenu, setFilterPeriodeMenu] = useState("semua");
  const [filterKategoriMenu, setFilterKategoriMenu] = useState("Semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Drawer kiri atas
  const [drawerBuka, setDrawerBuka] = useState(false);

  // Modal Profil
  const [profilModalBuka, setProfilModalBuka] = useState(false);
  const [namaProfilInput, setNamaProfilInput] = useState("");
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);

  // Modal Tambah Menu
  const [menuModalBuka, setMenuModalBuka] = useState(false);
  const [menuNama, setMenuNama] = useState("");
  const [menuKategori, setMenuKategori] = useState("Minuman Panas");
  const [menuHarga, setMenuHarga] = useState("");
  const [menuStok, setMenuStok] = useState("20");
  const [menuStokAman, setMenuStokAman] = useState("10");
  const [menuSatuan, setMenuSatuan] = useState("gelas");
  const [menyimpanMenu, setMenyimpanMenu] = useState(false);

  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    Promise.all([
      getTransaksi(),
      getOmzet("harian"),
      getOmzet("bulanan"),
      getProduk(),
      getProfile(),
      getAnalitik().catch(() => null),
    ])
      .then(([dataTrx, dataHarian, dataBulanan, dataProduk, dataProfile, dataAnalitik]) => {
        setTransaksi(dataTrx);
        setOmzetHarian(dataHarian);
        setOmzetBulanan(dataBulanan);
        setProduk(dataProduk);
        setProfile(dataProfile);
        setAnalitik(dataAnalitik || DS_INSIGHT_REFERENCE);
        setNamaProfilInput(dataProfile?.nama || "");
      })
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  function bukaModalProfil() {
    setNamaProfilInput(profile?.nama || "Pemilik Segoro 401");
    setDrawerBuka(false);
    setProfilModalBuka(true);
  }

  function bukaModalTambahMenu() {
    setMenuNama("");
    setMenuKategori("Minuman Panas");
    setMenuHarga("");
    setMenuStok("20");
    setMenuStokAman("10");
    setMenuSatuan("gelas");
    setDrawerBuka(false);
    setMenuModalBuka(true);
  }

  async function handleSimpanProfil(e) {
    e.preventDefault();
    setMenyimpanProfil(true);
    try {
      const updated = await updateProfile({ nama: namaProfilInput });
      setProfile(updated);
      setProfilModalBuka(false);
      showToast("Profil berhasil diperbarui.", "success");
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpanProfil(false);
    }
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

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const leftTopMenuButton = (
    <button
      type="button"
      className="dashboard-topbar-menu-btn"
      onClick={() => setDrawerBuka(true)}
      aria-label="Buka menu profil dan tambah menu"
      title="Menu & Profil"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
  );

  if (loading) {
    return (
      <Layout title="Beranda" leftSlot={leftTopMenuButton}>
        <Skeleton baris={5} />
      </Layout>
    );
  }
  if (error) {
    return (
      <Layout title="Beranda" leftSlot={leftTopMenuButton}>
        <p className="pesan-error">{error}</p>
      </Layout>
    );
  }

  const historisHarian = (omzetHarian?.data || []).filter((d) => d.tipe === "historis");
  const pemasukanHarian = historisHarian.length > 0 ? historisHarian[historisHarian.length - 1].omzet : 0;

  const historisBulanan = (omzetBulanan?.data || []).filter((d) => d.tipe === "historis");
  const pemasukanBulanan = historisBulanan.length > 0 ? historisBulanan[historisBulanan.length - 1].omzet : 0;

  const kategoriByName = new Map(
    produk.map((p) => [String(p.menu_name || "").trim().toLowerCase(), p.category || "Lainnya"])
  );

  const perMenuSemua = hitungPerMenu(transaksi);
  const topTerjual = perMenuSemua.slice(0, 4);

  const transaksiTersaring = transaksi.filter((trx) => {
    if (filterPeriodeMenu === "semua") return true;
    const tgl = new Date(trx.tanggal);
    if (Number.isNaN(tgl.getTime())) return true;
    const batasHari = filterPeriodeMenu === "7h" ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - batasHari);
    return tgl >= cutoff;
  });

  const perMenu = hitungPerMenu(transaksiTersaring, filterKategoriMenu, kategoriByName);
  const maxMenuQty = perMenu.reduce((max, item) => Math.max(max, item.qty), 0);
  const menuTerlaris = maxMenuQty > 0 ? perMenu.filter((item) => item.qty === maxMenuQty) : [];

  const analitikData = analitik || DS_INSIGHT_REFERENCE;
  const kategoriChartData = analitikData.kategori_teratas || [];
  const jamSibukData = analitikData.jam_sibuk_distribusi || [];
  const maxJamTrx = jamSibukData.reduce((m, d) => Math.max(m, Number(d.jumlah_transaksi) || 0), 0);

  const orderanTerbaru = [...transaksi]
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
    .slice(0, 6);

  const stokHabis = produk.filter((p) => p.current_stock === 0).length;
  const stokMenipis = produk.filter((p) => p.current_stock > 0 && p.current_stock < p.safety_stock).length;
  const stokAman = produk.length - stokHabis - stokMenipis;
  const semuaAman = produk.length > 0 && stokHabis === 0 && stokMenipis === 0;

  const infoMenipis = getKelasMenipis(stokMenipis);
  const infoHabis = getKelasHabis(stokHabis);

  const kategoriTersedia = [...new Set([...KATEGORI_DEFAULT, ...produk.map((p) => p.category)])];

  const heroContent = (
    <div>
      {/* DASHBOARD KIRI ATAS: PROFIL & TAMBAH MENU */}
      <div className="hero-top-actions">
        <button
          type="button"
          className="btn-hero-profile"
          onClick={bukaModalProfil}
          title="Lihat atau ubah profil"
        >
          <span className="hero-avatar">{getInisial(profile?.nama)}</span>
          <span className="hero-profile-text">
            <strong>Halo, {profile?.nama || "Pemilik"}!</strong>
            <small>Lihat Profil</small>
          </span>
        </button>

        <button
          type="button"
          className="btn-hero-addmenu"
          onClick={bukaModalTambahMenu}
        >
          + Tambah Menu
        </button>
      </div>

      <div className="hero-summary-card">
        <div className="hero-top-split">
          <div className="hero-col">
            <p className="hero-label-light">Pemasukan Harian</p>
            <p className="hero-daily-amount">{formatRupiah(pemasukanHarian)}</p>
          </div>
          <div className="hero-col">
            <p className="hero-label-light">Barang yang terjual</p>
            {topTerjual.length === 0 ? (
              <p className="catatan">Belum ada penjualan</p>
            ) : (
              <ul className="hero-sold-list">
                {topTerjual.map((item) => (
                  <li key={item.nama}>
                    <span className="hero-sold-name">{item.nama}</span>
                    <span className="hero-sold-qty">{item.qty}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="hero-bottom-monthly">
          <div>
            <p className="hero-monthly-label">Pemasukan Bulanan</p>
            <p className="hero-monthly-amount">
              {tampilBulanan ? formatRupiah(pemasukanBulanan) : "Rp ••••••••"}
            </p>
          </div>
          <button
            type="button"
            className="btn-eye-toggle"
            onClick={() => setTampilBulanan((v) => !v)}
            aria-label={tampilBulanan ? "Sembunyikan pemasukan bulanan" : "Tampilkan pemasukan bulanan"}
            title={tampilBulanan ? "Sembunyikan nominal" : "Tampilkan nominal"}
          >
            <EyeIcon visible={tampilBulanan} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <Layout title="Beranda" hero={heroContent} leftSlot={leftTopMenuButton}>
      {omzetHarian?.is_simulasi && (
        <SimulasiBadge catatan="Data historis simulasi (jam 06.00–20.59, belum termasuk HPP). Hanya untuk demo MVP." />
      )}

      <div className="section-head">
        <h2>Orderan Masuk</h2>
        <Link to="/riwayat" className="section-link">
          Lihat semua →
        </Link>
      </div>

      {orderanTerbaru.length === 0 ? (
        <div className="kartu">
          <p className="catatan" style={{ margin: 0 }}>Belum ada orderan masuk.</p>
        </div>
      ) : (
        <div className="order-stack">
          {orderanTerbaru.map((trx) => (
            <div key={trx.id} className="order-row">
              <ul className="order-row-items">
                {trx.items.map((item, idx) => (
                  <li key={`${trx.id}-${item.menu_id || idx}`}>
                    {item.nama} {item.qty}
                  </li>
                ))}
              </ul>
              <div className="order-row-meta">
                <div className="order-row-code">
                  {trx.id} · {trx.payment_method || "Tunai"}
                </div>
                <div className="order-row-time">{formatTanggal(trx.tanggal)}</div>
                <div className="order-row-total">{formatRupiah(trx.total)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-head">
        <h2>Indikator Risiko Stok</h2>
        <Link to="/stock-advisor" className="section-link">
          Smart Stock Advisor →
        </Link>
      </div>

      <div className="kartu-baris">
        <div className={`kartu ${semuaAman ? "kartu-status-aman" : ""}`}>
          <h3>Stok Aman</h3>
          <p className="nilai">{stokAman}</p>
          <p className="kartu-sub">Stok ≥ batas aman</p>
        </div>
        <div className={`kartu ${infoMenipis.kelas}`}>
          <h3>Menipis (&lt; Aman)</h3>
          <p className="nilai">{stokMenipis}</p>
          <p className="kartu-sub">{infoMenipis.label}</p>
        </div>
        <div className={`kartu ${infoHabis.kelas}`}>
          <h3>Stok Habis</h3>
          <p className="nilai">{stokHabis}</p>
          <p className="kartu-sub">{infoHabis.label}</p>
        </div>
        <div className="kartu">
          <h3>Total Menu / Trx</h3>
          <p className="nilai">{produk.length} / {transaksi.length}</p>
          <p className="kartu-sub">Menu aktif / transaksi</p>
        </div>
      </div>

      <div className="risk-param-bar" aria-label="Parameter warna risiko stok">
        <span className="risk-param-title">Parameter warna:</span>
        <span className="risk-param-chip is-aman">0 bermasalah / Semua aman: Hijau-Netral</span>
        <span className="risk-param-chip is-waspada">Menipis 1–4: Kuning</span>
        <span className="risk-param-chip is-tinggi">Menipis ≥5: Oranye</span>
        <span className="risk-param-chip is-bahaya">Habis 1–2: Merah</span>
        <span className="risk-param-chip is-kritis">Habis ≥3: Merah Kritis</span>
      </div>

      <div className="tablet-grid-2">
        <div className="kartu">
          <h2>Tren Omzet</h2>
          <OmzetChart data={omzetHarian?.data || []} />
        </div>

        <div className="kartu">
          <h2>Penjualan per Menu</h2>
          <div className="chip-bar" style={{ marginBottom: 10 }}>
            {[
              { id: "semua", label: "Semua Waktu" },
              { id: "7h", label: "7 Hari" },
              { id: "30h", label: "30 Hari" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                className={`chip ${filterPeriodeMenu === p.id ? "active" : ""}`}
                onClick={() => setFilterPeriodeMenu(p.id)}
              >
                {p.label}
              </button>
            ))}
            <select
              aria-label="Filter kategori menu"
              value={filterKategoriMenu}
              onChange={(e) => setFilterKategoriMenu(e.target.value)}
              style={{ maxWidth: 180 }}
            >
              <option value="Semua">Semua Kategori</option>
              {kategoriTersedia.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>
          {perMenu.length > 0 && (
            <div className="chart-legend-bar">
              <span className="chart-legend-item chart-legend-dominant">
                <span className="legend-swatch legend-swatch-dominant" />
                Tertinggi: {menuTerlaris.map((m) => m.nama).join(", ")} ({maxMenuQty})
              </span>
              <span className="chart-legend-item">
                <span className="legend-swatch legend-swatch-normal" />
                Menu lain
              </span>
            </div>
          )}
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perMenu} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
              <XAxis dataKey="nama" stroke="#666e60" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#666e60" fontSize={12} />
              <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }} />
              <Bar dataKey="qty" name="Terjual" radius={[6, 6, 0, 0]}>
                {perMenu.map((entry) => {
                  const isHighest = maxMenuQty > 0 && entry.qty === maxMenuQty;
                  return (
                    <Cell
                      key={entry.nama}
                      fill={isHighest ? "#166534" : "#c2ceb0"}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="section-head">
        <h2>Analitik Bisnis (Data Science)</h2>
        <Link to="/omzet" className="section-link">
          Laporan Omzet →
        </Link>
      </div>

      {analitikData.is_simulasi && (
        <SimulasiBadge
          catatan={
            analitikData.pola_waktu?.catatan_keterbatasan_jam ||
            "Data simulasi cabang terpilih merekam pukul 06:00-20:59 (belum termasuk HPP)."
          }
        />
      )}

      <div className="tablet-grid-2">
        <div className="kartu">
          <h2>Kontribusi Omzet per Kategori</h2>
          <p className="catatan" style={{ marginTop: 0 }}>
            Sumber: {analitikData.kategori_sumber === "database" ? "Transaksi database" : "Referensi 181 hari simulasi DS"}
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={kategoriChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
              <XAxis dataKey="category" stroke="#666e60" fontSize={12} />
              <YAxis stroke="#666e60" fontSize={11} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
              <Tooltip
                contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }}
                formatter={(value, _name, props) => [
                  `${formatRupiah(value)} (${props?.payload?.persen_omzet ?? 0}%)`,
                  "Omzet",
                ]}
              />
              <Bar dataKey="total_omzet" name="Omzet" radius={[6, 6, 0, 0]}>
                {kategoriChartData.map((entry, idx) => (
                  <Cell key={entry.category} fill={idx === 0 ? "#166534" : "#c2ceb0"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="kartu">
          <h2>Pola Jam Sibuk ({analitikData.pola_waktu?.jam_sibuk_simulasi || "10:00"})</h2>
          <p className="catatan" style={{ marginTop: 0 }}>
            {analitikData.jam_sibuk_sumber === "database"
              ? "Berdasarkan jam transaksi aktual di database."
              : "Pola simulasi DS (06.00–20.59, puncak jam 10.00)."}
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={jamSibukData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
              <XAxis dataKey="jam" stroke="#666e60" fontSize={11} />
              <YAxis allowDecimals={false} stroke="#666e60" fontSize={11} />
              <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }} />
              <Bar dataKey="jumlah_transaksi" name="Transaksi" radius={[6, 6, 0, 0]}>
                {jamSibukData.map((entry) => (
                  <Cell
                    key={entry.jam}
                    fill={maxJamTrx > 0 && entry.jumlah_transaksi === maxJamTrx ? "#166534" : "#c2ceb0"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="kartu-baris" style={{ marginTop: 14 }}>
        <div className="kartu kartu-sand">
          <h3>Rasio Weekend vs Weekday</h3>
          <p className="nilai">{analitikData.pola_waktu?.rasio_weekend_vs_weekday ?? 0.98}x</p>
          <p className="kartu-sub">Perbandingan omzet rata-rata akhir pekan terhadap hari kerja</p>
        </div>
        <div className="kartu">
          <h3>Menu Paling Stabil</h3>
          <p className="nilai" style={{ fontSize: "1.05rem" }}>
            {analitikData.stabilitas_permintaan?.paling_stabil?.menu_name || "Mi Goreng Telur"}
          </p>
          <p className="kartu-sub">
            Koefisien variasi (CV): {analitikData.stabilitas_permintaan?.paling_stabil?.cv ?? 0.405}
          </p>
        </div>
        <div className="kartu">
          <h3>Menu Paling Fluktuatif</h3>
          <p className="nilai" style={{ fontSize: "1.05rem" }}>
            {analitikData.stabilitas_permintaan?.paling_fluktuatif?.menu_name || "Drink Beng-Beng"}
          </p>
          <p className="kartu-sub">
            CV: {analitikData.stabilitas_permintaan?.paling_fluktuatif?.cv ?? 0.657} (pantau stok aman lebih ketat)
          </p>
        </div>
      </div>

      {/* DRAWER KIRI ATAS: PROFIL, TAMBAH MENU & NAVIGASI */}
      {drawerBuka && (
        <div className="pos-drawer-backdrop" onClick={() => setDrawerBuka(false)}>
          <div className="pos-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="pos-drawer-head">
              <div>
                <strong>{profile?.nama || "Pemilik Segoro 401"}</strong>
                <span className="pos-drawer-role">
                  @{profile?.username || "pemilik"} · {profile?.role === "pemilik" ? "Pemilik" : "Kasir"}
                </span>
              </div>
              <button
                type="button"
                className="pos-icon-btn"
                onClick={() => setDrawerBuka(false)}
                aria-label="Tutup menu"
              >
                ✕
              </button>
            </div>

            <div className="dashboard-drawer-actions">
              <button type="button" className="btn-ghost" onClick={bukaModalProfil}>
                Profil Akun
              </button>
              <button type="button" onClick={bukaModalTambahMenu}>
                + Tambah Menu Baru
              </button>
            </div>

            <nav className="pos-drawer-nav">
              {DRAWER_MENU_PEMILIK.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="pos-drawer-link"
                  onClick={() => setDrawerBuka(false)}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="pos-drawer-foot">
              <button type="button" className="btn-ghost" onClick={handleLogout} style={{ width: "100%" }}>
                Keluar Akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PROFIL */}
      {profilModalBuka && (
        <div className="modal-backdrop" onClick={() => !menyimpanProfil && setProfilModalBuka(false)}>
          <form
            className="modal-card"
            onSubmit={handleSimpanProfil}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="profile-modal-head">
              <div className="profile-modal-avatar">{getInisial(profile?.nama)}</div>
              <div>
                <h3 style={{ margin: 0 }}>Profil Pengguna</h3>
                <p className="catatan" style={{ margin: 0 }}>
                  Warung Kopi Segoro 401 · {profile?.role === "pemilik" ? "Pemilik" : "Kasir"}
                </p>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="profil-username">Username</label>
              <input id="profil-username" value={profile?.username || "pemilik"} disabled />
            </div>

            <div className="login-field">
              <label htmlFor="profil-nama">Nama Tampilan</label>
              <input
                id="profil-nama"
                value={namaProfilInput}
                onChange={(e) => setNamaProfilInput(e.target.value)}
                placeholder="Masukkan nama tampilan"
                required
                autoFocus
              />
            </div>

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setProfilModalBuka(false)}
                disabled={menyimpanProfil}
              >
                Tutup
              </button>
              <button type="submit" disabled={menyimpanProfil || !namaProfilInput.trim()}>
                {menyimpanProfil ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TAMBAH MENU BARU */}
      {menuModalBuka && (
        <div className="modal-backdrop" onClick={() => !menyimpanMenu && setMenuModalBuka(false)}>
          <form
            className="modal-card"
            onSubmit={handleTambahMenu}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Tambah Menu Baru</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Menu baru akan langsung muncul di Kasir dan Manajemen Stok.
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
