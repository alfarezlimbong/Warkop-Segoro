import { useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import SimulasiBadge from "../components/SimulasiBadge";
import { useToast } from "../components/toastContext";
import { getRekomendasi } from "../services/advisor";
import { ambilPesanError } from "../services/helpers";
import { DS_PANDUAN_UMKM } from "../data/dsInsight";

function BadgeRisiko({ status }) {
  if (status === "KRITIS") return <span className="badge badge-merah">KRITIS</span>;
  if (status === "WASPADA") return <span className="badge badge-kuning">WASPADA</span>;
  if (status === "AMAN") return <span className="badge badge-hijau">AMAN</span>;
  return <span>-</span>;
}

function UsulanRestok({ item }) {
  if (item.recommended_restock == null) {
    return <span>Data stok/parameter belum lengkap</span>;
  }
  if (item.recommended_restock === 0) {
    return <span className="badge badge-hijau">Tidak perlu restok</span>;
  }
  return <span className="badge badge-merah">+{item.recommended_restock} {item.unit}</span>;
}

export default function StockAdvisor() {
  const [hasil, setHasil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filterRisiko, setFilterRisiko] = useState("SEMUA");
  const [panduanBuka, setPanduanBuka] = useState(false);
  const { showToast } = useToast();

  async function handleHitung() {
    setLoading(true);
    setError("");
    try {
      const data = await getRekomendasi();
      setHasil(data);
      showToast("Rekomendasi restok berhasil dihitung.", "success");
    } catch (err) {
      const msg = ambilPesanError(err);
      setError(msg);
      showToast(`Layanan AI gagal dimuat: ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  }

  const rekomendasiTersaring = (hasil?.recommendations || []).filter((item) => {
    if (filterRisiko === "SEMUA") return true;
    return item.risk_status === filterRisiko;
  });

  return (
    <Layout
      title="Smart Stock Advisor"
      subtitle="Prediksi permintaan 3 hari ke depan dan saran jumlah restok per menu"
    >
      <div className="kartu">
        <p style={{ marginTop: 0 }}>
          Sistem memperkirakan kebutuhan tiap menu berdasarkan data historis dan batas stok aman.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button onClick={handleHitung} disabled={loading}>
            {loading ? "Menghitung rekomendasi..." : "Hitung Rekomendasi Restok"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setPanduanBuka((v) => !v)}
          >
            {panduanBuka ? "Tutup Panduan UMKM" : "Panduan Membaca Saran Stok"}
          </button>
        </div>
      </div>

      {panduanBuka && (
        <div className="kartu kartu-sand">
          <h3 style={{ marginTop: 0 }}>{DS_PANDUAN_UMKM.judul}</h3>
          <p style={{ marginBottom: 8 }}>
            <strong>Rumus:</strong> <code>{DS_PANDUAN_UMKM.rumus}</code>
          </p>
          <div style={{ display: "grid", gap: 6, marginBottom: 10 }}>
            {DS_PANDUAN_UMKM.artiStatus.map((item) => (
              <div key={item.status}>
                <span className={item.badgeClass} style={{ marginRight: 8 }}>{item.status}</span>
                <span>{item.keterangan}</span>
              </div>
            ))}
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {DS_PANDUAN_UMKM.modeSimulasi.map((teks, i) => (
              <li key={`sim-${i}`}>{teks}</li>
            ))}
            {DS_PANDUAN_UMKM.catatanPenting.map((teks, i) => (
              <li key={`note-${i}`}>{teks}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p className="pesan-error">
          Rekomendasi gagal dimuat: {error}. Aplikasi kasir tetap dapat digunakan seperti biasa.
        </p>
      )}

      {loading && <Skeleton baris={5} />}

      {hasil && !loading && (
        <>
          {hasil.is_simulasi && <SimulasiBadge catatan={hasil.disclaimer} />}

          {hasil.summary && (
            <div className="kartu-baris">
              <div className="kartu">
                <h3>Menu Kritis</h3>
                <p className="nilai" style={{ color: "var(--danger-text)" }}>
                  {hasil.summary.menu_kritis}
                </p>
              </div>
              <div className="kartu kartu-sand">
                <h3>Menu Waspada</h3>
                <p className="nilai" style={{ color: "var(--warning-text)" }}>
                  {hasil.summary.menu_waspada}
                </p>
              </div>
              <div className="kartu">
                <h3>Menu Aman</h3>
                <p className="nilai" style={{ color: "var(--success-text)" }}>
                  {hasil.summary.menu_aman}
                </p>
              </div>
              <div className="kartu">
                <h3>Total Restok</h3>
                <p className="nilai">{hasil.summary.total_unit_restock} unit</p>
              </div>
            </div>
          )}

          {hasil.narasi && (
            <div className="kartu kartu-sand">
              <h3>{hasil.narasi_sumber === "ai" ? "Penjelasan AI" : "Ringkasan Otomatis"}</h3>
              <p style={{ margin: "6px 0 0" }}>{hasil.narasi}</p>
            </div>
          )}

          <div className="section-head">
            <h2>Rekomendasi ({hasil.horizon_days} Hari ke Depan)</h2>
          </div>

          <div className="chip-bar">
            {["SEMUA", "KRITIS", "WASPADA", "AMAN"].map((st) => (
              <button
                key={st}
                type="button"
                className={`chip ${filterRisiko === st ? "active" : ""}`}
                onClick={() => setFilterRisiko(st)}
              >
                {st === "SEMUA" ? "Semua Status" : st}
              </button>
            ))}
          </div>

          {rekomendasiTersaring.length === 0 ? (
            <div className="kartu">
              <p className="catatan" style={{ margin: 0 }}>Tidak ada menu untuk status ini.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Menu</th>
                    <th>Risiko</th>
                    <th>Estimasi</th>
                    <th>Stok</th>
                    <th>Stok Aman</th>
                    <th>Usulan Restok</th>
                    <th>Dasar Hitung</th>
                  </tr>
                </thead>
                <tbody>
                  {rekomendasiTersaring.map((item) => (
                    <tr key={item.menu_id}>
                      <td style={{ fontWeight: 600 }}>{item.menu_name}</td>
                      <td><BadgeRisiko status={item.risk_status} /></td>
                      <td>{item.predicted_3d_qty} {item.unit}</td>
                      <td>{item.current_stock} {item.unit}</td>
                      <td>{item.safety_stock} {item.unit}</td>
                      <td><UsulanRestok item={item} /></td>
                      <td><code>{item.calculation_basis || "-"}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
