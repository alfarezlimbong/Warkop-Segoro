import { useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import SimulasiBadge from "../components/SimulasiBadge";
import { getRekomendasi } from "../services/advisor";
import { ambilPesanError } from "../services/helpers";

function UsulanRestok({ item }) {
  if (item.usulan_restok == null) {
    return <span>Data stok/parameter belum lengkap</span>;
  }
  if (item.usulan_restok === 0) {
    return <span className="badge badge-hijau">Tidak perlu restok</span>;
  }
  return <span className="badge badge-merah">+{item.usulan_restok} {item.satuan}</span>;
}

export default function StockAdvisor() {
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleHitung() {
    setLoading(true);
    setError("");
    try {
      const data = await getRekomendasi();
      setHasil(data);
    } catch (err) {
      setError(ambilPesanError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout title="Smart Stock Advisor">
      <p>Sistem memperkirakan kebutuhan tiap menu dan menyarankan jumlah restok.</p>

      <button onClick={handleHitung} disabled={loading}>
        {loading ? "Menghitung..." : "Hitung Rekomendasi Restok"}
      </button>

      {error && (
        <p className="pesan-error">
          Rekomendasi gagal dimuat: {error}. Aplikasi kasir tetap dapat digunakan.
        </p>
      )}

      {loading && <Skeleton baris={5} />}

      {hasil && !loading && (
        <>
          {hasil.is_simulasi && <SimulasiBadge />}

          <div className="kartu">
            <h3>
              {hasil.narasi_sumber === "ai" ? "Penjelasan AI" : "Ringkasan otomatis"}
            </h3>
            <p>{hasil.narasi}</p>
          </div>

          <p>Estimasi kebutuhan untuk {hasil.horizon_hari} hari ke depan.</p>

          {hasil.items.length === 0 ? (
            <p>Belum ada data menu untuk dihitung.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Menu</th><th>Estimasi permintaan</th><th>Stok tersedia</th>
                  <th>Stok aman</th><th>Dasar hitung</th><th>Usulan restok</th>
                </tr>
              </thead>
              <tbody>
                {hasil.items.map((item) => (
                  <tr key={item.produk_id}>
                    <td>{item.nama}</td>
                    <td>{item.estimasi_permintaan} {item.satuan}</td>
                    <td>{item.stok_tersedia} {item.satuan}</td>
                    <td>{item.stok_aman} {item.satuan}</td>
                    <td>
                      {item.usulan_restok == null
                        ? "-"
                        : `${item.estimasi_permintaan} + ${item.stok_aman} − ${item.stok_tersedia}`}
                    </td>
                    <td><UsulanRestok item={item} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <p className="catatan">
            Rumus: usulan restok = maks(0, estimasi permintaan + stok aman − stok tersedia).
          </p>
        </>
      )}
    </Layout>
  );
}