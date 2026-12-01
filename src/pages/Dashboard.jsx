import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../components/layout.jsx";
import Skeleton from "../components/Skeleton.jsx";
import SimulasiBadge from "../components/SimulasiBadge.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import { getTransaksi, getOmzet } from "../services/transaksi.js";
import { getProduk } from "../services/stok.js";
import { ambilPesanError } from "../services/helpers.js";
import { formatRupiah, formatTanggal } from "../utils/format.js";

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

// Menghitung total qty terjual per menu, urut dari terbanyak
function hitungPerMenu(transaksi) {
  const hasil = {};
  transaksi.forEach((trx) => {
    trx.items.forEach((item) => {
      hasil[item.nama] = (hasil[item.nama] || 0) + item.qty;
    });
  });
  return Object.entries(hasil)
    .map(([nama, qty]) => ({ nama, qty }))
    .sort((a, b) => b.qty - a.qty);
}

export default function Dashboard() {
  const [transaksi, setTransaksi] = useState([]);
  const [omzetHarian, setOmzetHarian] = useState(null);
  const [omzetBulanan, setOmzetBulanan] = useState(null);
  const [produk, setProduk] = useState([]);
  const [tampilBulanan, setTampilBulanan] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getTransaksi(), getOmzet("harian"), getOmzet("bulanan"), getProduk()])
      .then(([dataTrx, dataHarian, dataBulanan, dataProduk]) => {
        setTransaksi(dataTrx);
        setOmzetHarian(dataHarian);
        setOmzetBulanan(dataBulanan);
        setProduk(dataProduk);
      })
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout title="Beranda">
        <Skeleton baris={5} />
      </Layout>
    );
  }
  if (error) {
    return (
      <Layout title="Beranda">
        <p className="pesan-error">{error}</p>
      </Layout>
    );
  }

  const historisHarian = (omzetHarian?.data || []).filter((d) => d.tipe === "historis");
  const pemasukanHarian = historisHarian.length > 0 ? historisHarian[historisHarian.length - 1].omzet : 0;

  const historisBulanan = (omzetBulanan?.data || []).filter((d) => d.tipe === "historis");
  const pemasukanBulanan = historisBulanan.length > 0 ? historisBulanan[historisBulanan.length - 1].omzet : 0;

  const perMenu = hitungPerMenu(transaksi);
  const topTerjual = perMenu.slice(0, 4);

  const orderanTerbaru = [...transaksi]
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
    .slice(0, 6);

  const stokHabis = produk.filter((p) => p.current_stock === 0).length;
  const stokMenipis = produk.filter((p) => p.current_stock > 0 && p.current_stock < p.safety_stock).length;
  const stokAman = produk.length - stokHabis - stokMenipis;

  const heroContent = (
    <div>
      <p className="hero-greeting">Hello!</p>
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
    <Layout title="Beranda" hero={heroContent}>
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
        <div className="kartu">
          <h3>Stok Aman</h3>
          <p className="nilai">{stokAman}</p>
        </div>
        <div className="kartu kartu-sand">
          <h3>Menipis (&lt; Aman)</h3>
          <p className="nilai">{stokMenipis}</p>
        </div>
        <div className="kartu">
          <h3>Stok Habis</h3>
          <p className="nilai" style={{ color: stokHabis > 0 ? "var(--danger-text)" : undefined }}>
            {stokHabis}
          </p>
        </div>
        <div className="kartu">
          <h3>Total Transaksi</h3>
          <p className="nilai">{transaksi.length}</p>
        </div>
      </div>

      <div className="tablet-grid-2">
        <div className="kartu">
          <h2>Tren Omzet</h2>
          <OmzetChart data={omzetHarian?.data || []} />
        </div>

        <div className="kartu">
          <h2>Penjualan per Menu</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perMenu} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
              <XAxis dataKey="nama" stroke="#666e60" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#666e60" fontSize={12} />
              <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }} />
              <Bar dataKey="qty" name="Terjual" fill="#93a57c" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Layout>
  );
}
