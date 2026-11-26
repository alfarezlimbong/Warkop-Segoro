import { useEffect, useState } from "react";
import Layout from "../components/layout.jsx";
import Skeleton from "../components/Skeleton.jsx";
import SimulasiBadge from "../components/SimulasiBadge.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import { getOmzet } from "../services/transaksi.js";
import { ambilPesanError } from "../services/helpers.js";
import { formatRupiah, formatTanggalPendek } from "../utils/format.js";

export default function Omzet() {
  const [periode, setPeriode] = useState("harian");
  const [omzet, setOmzet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getOmzet(periode)
      .then((data) => {
        setOmzet(data);
        setError("");
      })
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, [periode]);

  function gantiPeriode(e) {
    setLoading(true);
    setPeriode(e.target.value);
  }

  return (
    <Layout title="Laporan Omzet">
      <div className="form-baris">
        <label>
          Periode:{" "}
          <select value={periode} onChange={gantiPeriode}>
            <option value="harian">Harian</option>
            <option value="mingguan">Mingguan</option>
            <option value="bulanan">Bulanan</option>
          </select>
        </label>
      </div>

      {loading && <Skeleton baris={4} />}
      {error && <p className="pesan-error">{error}</p>}

      {!loading && !error && omzet && (
        <>
          {omzet.is_simulasi && <SimulasiBadge />}
          <OmzetChart data={omzet.data} />

          <h2>Ringkasan</h2>
          <table>
            <thead>
              <tr><th>Tanggal</th><th>Omzet</th><th>Jenis</th></tr>
            </thead>
            <tbody>
              {omzet.data.map((d) => (
                <tr key={d.tanggal}>
                  <td>{formatTanggalPendek(d.tanggal)}</td>
                  <td>{formatRupiah(d.omzet)}</td>
                  <td>{d.tipe === "prediksi" ? "Prediksi" : "Historis"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Layout>
  );
}