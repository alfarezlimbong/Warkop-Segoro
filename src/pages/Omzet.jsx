import { useEffect, useState } from "react";
import Layout from "../components/layout.jsx";
import Skeleton from "../components/Skeleton.jsx";
import SimulasiBadge from "../components/SimulasiBadge.jsx";
import OmzetChart from "../components/OmzetChart.jsx";
import { getOmzet } from "../services/transaksi.js";
import { getProduk } from "../services/stok.js";
import { ambilPesanError } from "../services/helpers.js";
import { formatRupiah, formatTanggalPendek } from "../utils/format.js";

const PILIHAN_PERIODE = [
  { id: "harian", label: "Harian" },
  { id: "mingguan", label: "Mingguan" },
  { id: "bulanan", label: "Bulanan" },
];

export default function Omzet() {
  const [periode, setPeriode] = useState("harian");
  const [menuId, setMenuId] = useState("");
  const [daftarMenu, setDaftarMenu] = useState([]);
  const [omzet, setOmzet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getProduk()
      .then((items) => setDaftarMenu(items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    getOmzet(periode, menuId)
      .then((data) => {
        setOmzet(data);
        setError("");
      })
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, [periode, menuId]);

  function gantiPeriode(nextPeriode) {
    if (nextPeriode === periode) return;
    setLoading(true);
    setPeriode(nextPeriode);
  }

  function gantiMenu(nextMenuId) {
    if (nextMenuId === menuId) return;
    setLoading(true);
    setMenuId(nextMenuId);
  }

  const listData = omzet?.data || [];
  const maxOmzet = listData.reduce((max, d) => Math.max(max, Number(d.omzet) || 0), 0);
  const totalHistoris = listData
    .filter((d) => d.tipe === "historis")
    .reduce((acc, d) => acc + d.omzet, 0);
  const totalPrediksi = listData
    .filter((d) => d.tipe === "prediksi")
    .reduce((acc, d) => acc + d.omzet, 0);

  return (
    <Layout
      title="Laporan Omzet"
      subtitle="Pantau pemasukan historis dan estimasi periode berikutnya"
    >
      <div className="chip-bar" role="tablist" aria-label="Filter periode dan menu omzet">
        {PILIHAN_PERIODE.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`chip ${periode === p.id ? "active" : ""}`}
            onClick={() => gantiPeriode(p.id)}
          >
            {p.label}
          </button>
        ))}
        <select
          aria-label="Filter menu laporan omzet"
          value={menuId}
          onChange={(e) => gantiMenu(e.target.value)}
          style={{ maxWidth: 230 }}
        >
          <option value="">Semua Menu</option>
          {daftarMenu.map((m) => (
            <option key={m.menu_id} value={m.menu_id}>
              {m.menu_name}
            </option>
          ))}
        </select>
      </div>

      {loading && <Skeleton baris={4} />}
      {error && <p className="pesan-error">{error}</p>}

      {!loading && !error && omzet && (
        <>
          {omzet.is_simulasi && (
            <SimulasiBadge catatan="Data historis simulasi (jam 06.00–20.59, belum termasuk HPP). Hanya untuk demo MVP." />
          )}

          <div className="kartu-baris">
            <div className="kartu kartu-sand">
              <h3>Total Historis ({periode})</h3>
              <p className="nilai">{formatRupiah(totalHistoris)}</p>
            </div>
            <div className="kartu">
              <h3>Estimasi Prediksi</h3>
              <p className="nilai">{formatRupiah(totalPrediksi)}</p>
            </div>
          </div>

          <div className="kartu">
            <h2>Grafik Tren Omzet</h2>
            <OmzetChart data={listData} />
          </div>

          <div className="section-head">
            <h2>Ringkasan per Tanggal</h2>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Omzet</th>
                  <th>Jenis</th>
                </tr>
              </thead>
              <tbody>
                {listData.map((d) => {
                  const isTertinggi = maxOmzet > 0 && Number(d.omzet) === maxOmzet;
                  return (
                    <tr key={d.tanggal} className={isTertinggi ? "row-tertinggi" : undefined}>
                      <td>{formatTanggalPendek(d.tanggal)}</td>
                      <td style={{ fontWeight: 700 }}>
                        {formatRupiah(d.omzet)}{" "}
                        {isTertinggi && <span className="badge badge-puncak">Tertinggi</span>}
                      </td>
                      <td>
                        <span className={d.tipe === "prediksi" ? "badge badge-prediksi" : "badge badge-hijau"}>
                          {d.tipe === "prediksi" ? "Prediksi" : "Realitas"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Layout>
  );
}
