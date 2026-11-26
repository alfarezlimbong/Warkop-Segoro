import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../components/layout.jsx";
import Skeleton from "../components/Skeleton.jsx";
import SimulasiBadge from "../components/SimulasiBadge.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import { getTransaksi, getOmzet } from "../services/transaksi.js";
import { ambilPesanError } from "../services/helpers.js";
import { formatRupiah } from "../utils/format.js";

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
  const [omzet, setOmzet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getTransaksi(), getOmzet("harian")])
      .then(([dataTrx, dataOmzet]) => {
        setTransaksi(dataTrx);
        setOmzet(dataOmzet);
      })
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Layout title="Dashboard"><Skeleton baris={4} /></Layout>;
  }
  if (error) {
    return <Layout title="Dashboard"><p className="pesan-error">{error}</p></Layout>;
  }

  const totalOmzet = omzet.data
    .filter((d) => d.tipe === "historis")
    .reduce((jumlah, d) => jumlah + d.omzet, 0);
  const perMenu = hitungPerMenu(transaksi);
  const terlaris = perMenu[0];

  return (
    <Layout title="Dashboard">
      {omzet.is_simulasi && <SimulasiBadge />}

      <div className="kartu-baris">
        <div className="kartu">
          <h3>Total omzet (historis)</h3>
          <p className="nilai">{formatRupiah(totalOmzet)}</p>
        </div>
        <div className="kartu">
          <h3>Jumlah transaksi</h3>
          <p className="nilai">{transaksi.length}</p>
        </div>
        <div className="kartu">
          <h3>Menu terlaris</h3>
          <p className="nilai">{terlaris ? terlaris.nama : "-"}</p>
        </div>
      </div>

      <h2>Tren omzet</h2>
      <OmzetChart data={omzet.data} />

      <h2>Penjualan per menu</h2>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={perMenu}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="nama" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="qty" name="Terjual" fill="#1d4ed8" />
        </BarChart>
      </ResponsiveContainer>

      <p><Link to="/stock-advisor">Lihat rekomendasi restok →</Link></p>
    </Layout>
  );
}