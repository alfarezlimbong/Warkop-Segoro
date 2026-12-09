import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Layout from "../components/layout.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { DS_INSIGHT_REFERENCE } from "../data/dsInsight.js";
import { getRekomendasi } from "../services/advisor.js";
import { ambilPesanError } from "../services/helpers.js";
import { getProduk } from "../services/stok.js";
import { getAnalitik, getOmzet, getTransaksi } from "../services/transaksi.js";
import { formatRupiah } from "../utils/format.js";

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.77 21.77 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c7 0 11 7 11 7a21.77 21.77 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function CashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

function hitungPerMenu(transaksi, kategoriFilter = "Semua", kategoriByName = null) {
  const hasil = {};
  transaksi.forEach((trx) => {
    (trx.items || []).forEach((item) => {
      if (kategoriFilter !== "Semua" && kategoriByName) {
        const kat =
          kategoriByName.get(String(item.nama || "").trim().toLowerCase()) ||
          "Lainnya";
        if (kat !== kategoriFilter) return;
      }
      hasil[item.nama] = (hasil[item.nama] || 0) + Number(item.qty || 0);
    });
  });
  return Object.entries(hasil)
    .map(([nama, qty]) => ({ nama, qty }))
    .sort((a, b) => b.qty - a.qty);
}

function formatHariIni() {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Dashboard() {
  const [transaksi, setTransaksi] = useState([]);
  const [omzetHarian, setOmzetHarian] = useState(null);
  const [omzetBulanan, setOmzetBulanan] = useState(null);
  const [produk, setProduk] = useState([]);
  const [analitik, setAnalitik] = useState(null);
  const [advisorData, setAdvisorData] = useState(null);

  const [tampilBulanan, setTampilBulanan] = useState(true);
  const [filterPeriodeMenu, setFilterPeriodeMenu] = useState("semua");
  const [filterKategoriMenu, setFilterKategoriMenu] = useState("Semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let aktif = true;

    Promise.all([
      getTransaksi(),
      getOmzet("harian"),
      getOmzet("bulanan"),
      getProduk(),
      getAnalitik().catch(() => null),
    ])
      .then(([dataTrx, dataHarian, dataBulanan, dataProduk, dataAnalitik]) => {
        if (!aktif) return;
        setTransaksi(dataTrx);
        setOmzetHarian(dataHarian);
        setOmzetBulanan(dataBulanan);
        setProduk(dataProduk);
        setAnalitik(dataAnalitik || DS_INSIGHT_REFERENCE);
      })
      .catch((err) => {
        if (!aktif) return;
        setError(ambilPesanError(err));
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });

    // Muat prioritas restok di latar belakang agar halaman ringkasan tetap responsif
    getRekomendasi()
      .then((rec) => {
        if (aktif && rec) setAdvisorData(rec);
      })
      .catch(() => {});

    return () => {
      aktif = false;
    };
  }, []);

  const kategoriByName = useMemo(
    () =>
      new Map(
        produk.map((p) => [
          String(p.menu_name || "").trim().toLowerCase(),
          p.category || "Lainnya",
        ])
      ),
    [produk]
  );

  const kategoriTersedia = useMemo(
    () => [...new Set(produk.map((p) => p.category).filter(Boolean))],
    [produk]
  );

  const transaksiTersaring = useMemo(() => {
    return transaksi.filter((trx) => {
      if (filterPeriodeMenu === "semua") return true;
      const tgl = new Date(trx.tanggal);
      if (Number.isNaN(tgl.getTime())) return true;
      const batasHari = filterPeriodeMenu === "7h" ? 7 : 30;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - batasHari);
      return tgl >= cutoff;
    });
  }, [transaksi, filterPeriodeMenu]);

  const perMenuSemua = useMemo(() => hitungPerMenu(transaksi), [transaksi]);
  const perMenuFilter = useMemo(
    () => hitungPerMenu(transaksiTersaring, filterKategoriMenu, kategoriByName),
    [transaksiTersaring, filterKategoriMenu, kategoriByName]
  );

  // Prioritas restok dari Smart Stock Advisor atau fallback perhitungan stok lokal
  const prioritasRestok = useMemo(() => {
    if (advisorData?.recommendations?.length) {
      return advisorData.recommendations
        .filter((r) => r.risk_status === "KRITIS" || r.risk_status === "WASPADA")
        .sort((a, b) => {
          if (a.risk_status !== b.risk_status) {
            return a.risk_status === "KRITIS" ? -1 : 1;
          }
          return (Number(b.recommended_restock) || 0) - (Number(a.recommended_restock) || 0);
        })
        .slice(0, 5);
    }

    return produk
      .filter((p) => p.current_stock <= p.safety_stock)
      .map((p) => ({
        menu_id: p.menu_id,
        menu_name: p.menu_name,
        current_stock: p.current_stock,
        safety_stock: p.safety_stock,
        unit: p.unit,
        recommended_restock: Math.max(0, p.safety_stock * 2 - p.current_stock),
        risk_status: p.current_stock === 0 || p.current_stock < p.safety_stock ? "KRITIS" : "WASPADA",
      }))
      .sort((a, b) => a.current_stock - b.current_stock)
      .slice(0, 5);
  }, [advisorData, produk]);

  if (loading) {
    return (
      <Layout
        title="Ringkasan Warung"
        subtitle={`${formatHariIni()} · Memuat ringkasan analitik`}
      >
        <Skeleton baris={5} />
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Ringkasan Warung">
        <p className="pesan-error">{error}</p>
      </Layout>
    );
  }

  const analitikData = analitik || DS_INSIGHT_REFERENCE;
  const isSimulasi = Boolean(omzetHarian?.is_simulasi || analitikData?.is_simulasi);

  const historisHarian = (omzetHarian?.data || []).filter((d) => d.tipe === "historis");
  const prediksiHarian = (omzetHarian?.data || []).filter((d) => d.tipe === "prediksi");
  const pemasukanHarian =
    historisHarian.length > 0
      ? Number(historisHarian[historisHarian.length - 1].omzet) || 0
      : 0;
  const pemasukanKemarin =
    historisHarian.length > 1
      ? Number(historisHarian[historisHarian.length - 2].omzet) || 0
      : 0;

  let labelDeltaHarian = "Hari ini";
  if (pemasukanKemarin > 0) {
    const selisihPersen = ((pemasukanHarian - pemasukanKemarin) / pemasukanKemarin) * 100;
    const tanda = selisihPersen >= 0 ? "+" : "";
    labelDeltaHarian = `${tanda}${selisihPersen.toFixed(1).replace(".", ",")}% vs kemarin`;
  }

  const rataHarian =
    historisHarian.length > 0
      ? Math.round(
          historisHarian.reduce((acc, item) => acc + (Number(item.omzet) || 0), 0) /
            historisHarian.length
        )
      : 0;

  const historisBulanan = (omzetBulanan?.data || []).filter((d) => d.tipe === "historis");
  const pemasukanBulanan =
    historisBulanan.length > 0
      ? Number(historisBulanan[historisBulanan.length - 1].omzet) || 0
      : pemasukanHarian;

  const stokKosong = produk.filter((p) => p.current_stock === 0).length;
  const stokMenipis = produk.filter(
    (p) => p.current_stock > 0 && p.current_stock < p.safety_stock
  ).length;
  const stokAman = Math.max(0, produk.length - stokKosong - stokMenipis);

  const top3Menu = perMenuSemua.slice(0, 3);
  const topMenuBars = perMenuFilter.slice(0, 8);
  const maxBarQty = Math.max(...topMenuBars.map((m) => m.qty), 1);

  const kategoriChartData = analitikData.kategori_teratas || [];
  const maxKatOmzet = Math.max(
    ...kategoriChartData.map((k) => Number(k.total_omzet) || 0),
    1
  );

  const jamSibukData = analitikData.jam_sibuk_distribusi || [];
  const maxJamTrx = jamSibukData.reduce(
    (m, d) => Math.max(m, Number(d.jumlah_transaksi) || 0),
    0
  );

  const simulasiPill = isSimulasi ? (
    <div className="bento-simulasi-pill">
      <strong>SIMULASI</strong>
      <span>· Demo 06.00–20.59 (belum termasuk HPP)</span>
    </div>
  ) : null;

  return (
    <Layout
      title="Ringkasan Warung"
      subtitle={`${formatHariIni()} · Pantauan omzet, kesehatan stok, dan analitik penjualan`}
      headerRight={simulasiPill}
    >
      <div className="bento-stack">
        {/* 1. BARIS KPI BENTO 4 KOLOM SEJAJAR */}
        <section className="bento-kpi-grid" aria-label="Metrik utama warung">
          {/* Card 1: Hero Pemasukan Hari Ini */}
          <div className="bento-card bento-card-hero">
            <div className="bento-kpi-top">
              <span className="bento-hero-label">Pemasukan Hari Ini</span>
              <span className="bento-hero-icon" aria-hidden="true">
                <CashIcon />
              </span>
            </div>
            <div>
              <div className="bento-kpi-value bento-kpi-value-hero">
                {formatRupiah(pemasukanHarian)}
              </div>
              <div className="bento-hero-meta">
                <span className="bento-hero-badge">{labelDeltaHarian}</span>
                <span className="bento-hero-trx">{transaksi.length} transaksi</span>
              </div>
            </div>
          </div>

          {/* Card 2: Pemasukan Bulanan + Eye Toggle */}
          <div className="bento-card">
            <div className="bento-kpi-top">
              <span className="bento-kpi-label">Pemasukan Bulanan</span>
              <button
                type="button"
                className="bento-eye-btn"
                onClick={() => setTampilBulanan((v) => !v)}
                title={tampilBulanan ? "Sembunyikan nominal" : "Tampilkan nominal"}
                aria-label={
                  tampilBulanan
                    ? "Sembunyikan pemasukan bulanan"
                    : "Tampilkan pemasukan bulanan"
                }
              >
                <EyeIcon visible={tampilBulanan} />
              </button>
            </div>
            <div>
              <div className="bento-kpi-value">
                {tampilBulanan ? formatRupiah(pemasukanBulanan) : "Rp ••••••••"}
              </div>
              <p className="bento-kpi-sub">
                {rataHarian > 0
                  ? `Rata-rata ${formatRupiah(rataHarian)} / hari`
                  : "Akumulasi periode berjalan"}
              </p>
            </div>
          </div>

          {/* Card 3: Kesehatan Stok */}
          <div className="bento-card">
            <div className="bento-kpi-top">
              <span className="bento-kpi-label">
                Kesehatan Stok ({produk.length} Menu)
              </span>
              <Link to="/stok" className="bento-link-inline">
                Kelola →
              </Link>
            </div>
            <div>
              <div className="bento-kpi-value">{stokAman} Aman</div>
              <div className="bento-pill-row">
                <Link
                  to="/stok?status=menipis"
                  className="bento-status-pill is-warning"
                >
                  {stokMenipis} Menipis
                </Link>
                <Link
                  to="/stok?status=kosong"
                  className="bento-status-pill is-danger"
                >
                  {stokKosong} Kosong
                </Link>
              </div>
            </div>
          </div>

          {/* Card 4: Top 3 Terlaris */}
          <div className="bento-card">
            <div className="bento-kpi-top">
              <span className="bento-kpi-label">Terlaris Periode Ini</span>
              <span className="bento-kpi-unit">Porsi</span>
            </div>
            {top3Menu.length === 0 ? (
              <p className="bento-kpi-sub" style={{ marginTop: 4 }}>
                Belum ada transaksi tercatat.
              </p>
            ) : (
              <ul className="bento-top-list">
                {top3Menu.map((item, idx) => (
                  <li key={item.nama} className="bento-top-item">
                    <span className="bento-top-name">
                      {idx + 1}. {item.nama}
                    </span>
                    <span
                      className={`bento-top-qty ${idx === 0 ? "is-first" : ""}`}
                    >
                      {item.qty}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 2. BARIS ANALITIK 2 KOLOM: TREN OMZET LINEAR + BAR HORIZONTAL PENJUALAN PER MENU */}
        <section className="bento-grid-12">
          {/* Kiri (7 kolom): Tren Omzet & Prediksi AI */}
          <div className="bento-card bento-col-7">
            <div className="bento-card-header">
              <div>
                <h2 className="bento-card-title">Tren Omzet &amp; Prediksi AI</h2>
                <p className="bento-card-sub">
                  {historisHarian.length > 0
                    ? `${historisHarian.length} hari historis${
                        prediksiHarian.length > 0
                          ? ` + estimasi ${prediksiHarian.length} hari ke depan`
                          : ""
                      }`
                    : "Menampilkan data historis & proyeksi"}
                </p>
              </div>
              <div className="bento-inline-legend">
                <span className="bento-legend-hist">
                  <i /> Historis
                </span>
                <span className="bento-legend-pred">
                  <i /> Prediksi AI
                </span>
              </div>
            </div>
            <OmzetChart data={omzetHarian?.data || []} compact />
          </div>

          {/* Kanan (5 kolom): Penjualan per Menu (Batang Horizontal) */}
          <div className="bento-card bento-col-5">
            <div className="bento-card-header">
              <div>
                <h2 className="bento-card-title">Penjualan per Menu</h2>
                <p className="bento-card-sub">
                  Semua label menu tampil utuh tanpa terpotong
                </p>
              </div>
              <span className="bento-link-inline">Unit terjual</span>
            </div>

            <div className="bento-filter-compact">
              <div className="bento-mini-tabs">
                {[
                  { id: "semua", label: "Semua" },
                  { id: "7h", label: "7H" },
                  { id: "30h", label: "30H" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`bento-mini-tab ${
                      filterPeriodeMenu === p.id ? "active" : ""
                    }`}
                    onClick={() => setFilterPeriodeMenu(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filter kategori menu"
                className="bento-mini-select"
                value={filterKategoriMenu}
                onChange={(e) => setFilterKategoriMenu(e.target.value)}
              >
                <option value="Semua">Semua Kategori</option>
                {kategoriTersedia.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>

            {topMenuBars.length === 0 ? (
              <p className="catatan" style={{ margin: "18px 0 0" }}>
                Belum ada penjualan pada filter ini.
              </p>
            ) : (
              <div className="bento-hbar-list">
                {topMenuBars.map((item, idx) => {
                  const pct = Math.max(8, Math.round((item.qty / maxBarQty) * 100));
                  return (
                    <div key={item.nama} className="bento-hbar-item">
                      <div className="bento-hbar-head">
                        <span className="bento-hbar-name">{item.nama}</span>
                        <span className="bento-hbar-val">{item.qty}</span>
                      </div>
                      <div className="bento-hbar-track">
                        <div
                          className={`bento-hbar-fill ${
                            idx === 0 ? "is-top" : ""
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 3. BARIS OPERASIONAL & ANALITIK DS (PENGGANTI AREA ORDERAN MASUK AGAR TIDAK KOSONG) + PRIORITAS RESTOK */}
        <section className="bento-grid-12">
          {/* Kiri (7 kolom): Total Menu/Trx, Insight Stabilitas & Kontribusi Kategori */}
          <div className="bento-card bento-col-7">
            <div className="bento-card-header">
              <div>
                <h2 className="bento-card-title">
                  Ringkasan Operasional &amp; Kontribusi Kategori
                </h2>
                <p className="bento-card-sub">
                  Sumber kategori:{" "}
                  {analitikData.kategori_sumber === "database"
                    ? "Transaksi aktual database"
                    : "Referensi simulasi Data Science"}
                </p>
              </div>
              <Link to="/omzet" className="bento-link-inline">
                Laporan Omzet →
              </Link>
            </div>

            {/* 4 Mini KPI termasuk Total Menu / Trx & Stabilitas tanpa CV */}
            <div className="bento-ops-subgrid">
              <div className="bento-ops-box">
                <span className="bento-ops-label">Total Menu / Trx</span>
                <strong className="bento-ops-val">
                  {produk.length} / {transaksi.length}
                </strong>
                <small className="bento-ops-note">Menu aktif / transaksi</small>
              </div>

              <div className="bento-ops-box is-sand">
                <span className="bento-ops-label">Weekend vs Weekday</span>
                <strong className="bento-ops-val">
                  {analitikData.pola_waktu?.rasio_weekend_vs_weekday ?? 0.98}x
                </strong>
                <small className="bento-ops-note">Rasio omzet akhir pekan</small>
              </div>

              <div className="bento-ops-box">
                <span className="bento-ops-label">Menu Paling Stabil</span>
                <strong className="bento-ops-val is-text">
                  {analitikData.stabilitas_permintaan?.paling_stabil?.menu_name ||
                    "Mi Goreng Telur"}
                </strong>
                <small className="bento-ops-note">Permintaan harian konsisten</small>
              </div>

              <div className="bento-ops-box">
                <span className="bento-ops-label">Menu Paling Fluktuatif</span>
                <strong className="bento-ops-val is-text">
                  {analitikData.stabilitas_permintaan?.paling_fluktuatif?.menu_name ||
                    "Drink Beng-Beng"}
                </strong>
                <small className="bento-ops-note">Pantau stok aman lebih ketat</small>
              </div>
            </div>

            {/* Kontribusi Omzet per Kategori (Horizontal Bar Bersih) */}
            <div className="bento-hbar-list" style={{ marginTop: 14 }}>
              {kategoriChartData.map((kat, idx) => {
                const omzetKat = Number(kat.total_omzet) || 0;
                const pct = Math.max(8, Math.round((omzetKat / maxKatOmzet) * 100));
                return (
                  <div key={kat.category} className="bento-hbar-item">
                    <div className="bento-hbar-head">
                      <span className="bento-hbar-name">{kat.category}</span>
                      <span className="bento-hbar-val">
                        {formatRupiah(omzetKat)}{" "}
                        <small style={{ fontWeight: 500, color: "#666e60" }}>
                          ({kat.persen_omzet ?? 0}%)
                        </small>
                      </span>
                    </div>
                    <div className="bento-hbar-track">
                      <div
                        className={`bento-hbar-fill ${idx === 0 ? "is-top" : ""}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kanan (5 kolom): Prioritas Restok (Integrasi Smart Stock Advisor) */}
          <div className="bento-card bento-card-flush bento-col-5">
            <div className="bento-flush-head">
              <h2 className="bento-card-title">Prioritas Restok</h2>
              <Link to="/stock-advisor" className="bento-link-inline">
                Buka Advisor →
              </Link>
            </div>

            {prioritasRestok.length === 0 ? (
              <div style={{ padding: "18px 20px" }}>
                <span className="bento-status-pill is-safe">SEMUA AMAN</span>
                <p className="catatan" style={{ margin: "8px 0 0" }}>
                  Seluruh menu saat ini berada di atas batas stok aman. Buka halaman Advisor untuk simulasi proyeksi 3 hari ke depan.
                </p>
              </div>
            ) : (
              <div className="bento-divide-list">
                {prioritasRestok.map((item) => {
                  const isKritis = item.risk_status === "KRITIS";
                  return (
                    <div key={item.menu_id} className="bento-restock-row">
                      <div style={{ minWidth: 0 }}>
                        <div className="bento-restock-name">{item.menu_name}</div>
                        <div className="bento-restock-sub">
                          Stok {item.current_stock} · Stok aman {item.safety_stock}
                          {Number(item.recommended_restock) > 0
                            ? ` · +${item.recommended_restock} ${item.unit}`
                            : ""}
                        </div>
                      </div>
                      <span
                        className={`bento-status-pill ${
                          isKritis ? "is-danger" : "is-warning"
                        }`}
                      >
                        {item.risk_status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 4. POLA JAM SIBUK WARUNG */}
        <section className="bento-card">
          <div className="bento-card-header">
            <div>
              <h2 className="bento-card-title">
                Pola Jam Sibuk (Puncak{" "}
                {analitikData.pola_waktu?.jam_sibuk_simulasi || "10:00"})
              </h2>
              <p className="bento-card-sub">
                {analitikData.jam_sibuk_sumber === "database"
                  ? "Berdasarkan distribusi jam transaksi aktual di database"
                  : "Distribusi jam ramai referensi Data Science (06.00–20.59)"}
              </p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart
              data={jamSibukData}
              margin={{ top: 6, right: 10, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e9e5d9"
                vertical={false}
              />
              <XAxis
                dataKey="jam"
                stroke="#666e60"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: "#e5e1d6" }}
              />
              <YAxis
                allowDecimals={false}
                stroke="#666e60"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  borderColor: "#e5e1d6",
                  fontSize: 12.5,
                }}
              />
              <Bar
                dataKey="jumlah_transaksi"
                name="Transaksi"
                radius={[6, 6, 0, 0]}
              >
                {jamSibukData.map((entry) => (
                  <Cell
                    key={entry.jam}
                    fill={
                      maxJamTrx > 0 && entry.jumlah_transaksi === maxJamTrx
                        ? "#556642"
                        : "#c2ceb0"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </Layout>
  );
}
