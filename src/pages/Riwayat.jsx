import { useEffect, useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { getTransaksi } from "../services/transaksi";
import { ambilPesanError } from "../services/helpers";
import { formatRupiah, formatTanggal } from "../utils/format";

export default function Riwayat() {
  const [transaksi, setTransaksi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getTransaksi()
      .then((data) => setTransaksi(data))
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Layout title="Riwayat Transaksi"><Skeleton baris={5} /></Layout>;
  }
  if (error) {
    return <Layout title="Riwayat Transaksi"><p className="pesan-error">{error}</p></Layout>;
  }
  if (transaksi.length === 0) {
    return <Layout title="Riwayat Transaksi"><p>Belum ada transaksi.</p></Layout>;
  }

  const terbaruDulu = [...transaksi].sort(
    (a, b) => new Date(b.tanggal) - new Date(a.tanggal)
  );

  return (
    <Layout title="Riwayat Transaksi">
      <table>
        <thead>
          <tr>
            <th>ID</th><th>Waktu</th><th>Item</th>
            <th>Total</th><th>Bayar</th><th>Kembalian</th>
          </tr>
        </thead>
        <tbody>
          {terbaruDulu.map((trx) => (
            <tr key={trx.id}>
              <td>{trx.id}</td>
              <td>{formatTanggal(trx.tanggal)}</td>
              <td>{trx.items.map((i) => `${i.qty}× ${i.nama}`).join(", ")}</td>
              <td>{formatRupiah(trx.total)}</td>
              <td>{formatRupiah(trx.bayar)}</td>
              <td>{formatRupiah(trx.kembalian)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}