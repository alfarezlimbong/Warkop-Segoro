import { useState } from "react";
import Layout from "../components/layout";
import SimulasiBadge from "../components/SimulasiBadge";
import Skeleton from "../components/Skeleton";
import { useToast } from "../components/toastContext";
import { DS_PANDUAN_UMKM } from "../data/dsInsight";
import { getRekomendasi } from "../services/advisor";
import { ambilPesanError } from "../services/helpers";

function BadgeRisiko({ status }) {
  if (status === "KRITIS") return <span className="badge badge-merah">KRITIS</span>;
  if (status === "WASPADA") return <span className="badge badge-kuning">WASPADA</span>;
  if (status === "AMAN") return <span className="badge badge-hijau">AMAN</span>;
  return <span>-</span>;
}

function UsulanRestok({ item }) {
  if (item.recommended_restock == null) {
    return <span>Data stok belum lengkap</span>;
  }
  if (item.recommended_restock === 0) {
    return <span className="badge badge-hijau">Tidak perlu restok</span>;
  }
  return (
    <span className="badge badge-merah">
      +{item.recommended_restock} {item.unit}
    </span>
  );
}

/**
 * Memecah narasi dari layanan AI (render.py) maupun narasi baseline/simulasi
 * agar tampil terstruktur, rapi, dan mudah dibaca oleh pemilik warung.
 */
function parseNarasiAdvisor(rawText) {
  const raw = String(rawText || "").trim();
  if (!raw) return null;

  const lines = raw.split(/\r?\n/);
  let labelHeader = "";
  const ringkasanParagraf = [];
  const prioritasItems = [];
  const saranParagraf = [];
  let catatan = "";

  let section = "ringkasan";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("[") && line.endsWith("]")) {
      labelHeader = line.slice(1, -1).trim();
      continue;
    }

    if (/^prioritas\s+restok\s*:/i.test(line)) {
      section = "prioritas";
      continue;
    }

    if (/^saran\s+tindakan\s*:/i.test(line)) {
      section = "saran";
      const rest = line.replace(/^saran\s+tindakan\s*:/i, "").trim();
      if (rest) saranParagraf.push(rest);
      continue;
    }

    if (/^catatan\s*:/i.test(line)) {
      catatan = line.replace(/^catatan\s*:/i, "").trim();
      section = "catatan";
      continue;
    }

    if (section === "prioritas" && line.startsWith("-")) {
      const isi = line.replace(/^-\s*/, "").trim();
      // Pola dari ai-segoro401/app/insight/render.py:
      // "Nama Menu (MNU-xxx): restok 50 gelas (estimasi ...; status KRITIS). Alasan..."
      const match = isi.match(
        /^(.+?)\s*(?:\((MNU-\d+)\))?\s*:\s*restok\s+([^()]+?)\s*\(([^)]+)\)\.\s*(.*)$/i
      );
      if (match) {
        const [, namaMenu, kodeMenu, jumlahRestok, detailMetrik, alasan] = match;
        const statusMatch = detailMetrik.match(/status\s+(KRITIS|WASPADA|AMAN)/i);
        const status = statusMatch ? statusMatch[1].toUpperCase() : "";
        const metrikBersih = detailMetrik
          .replace(/;\s*status\s+(KRITIS|WASPADA|AMAN)/i, "")
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean);

        prioritasItems.push({
          terstruktur: true,
          namaMenu: namaMenu.trim(),
          kodeMenu: kodeMenu || "",
          jumlahRestok: jumlahRestok.trim(),
          status,
          metrikList: metrikBersih,
          alasan: alasan.trim(),
        });
      } else {
        prioritasItems.push({
          terstruktur: false,
          teks: isi,
        });
      }
      continue;
    }

    if (section === "saran") {
      saranParagraf.push(line);
    } else if (section === "catatan") {
      catatan = catatan ? `${catatan} ${line}` : line;
    } else {
      ringkasanParagraf.push(line);
    }
  }

  return {
    labelHeader,
    ringkasanParagraf,
    prioritasItems,
    saranTeks: saranParagraf.join(" "),
    catatan,
  };
}

function RingkasanOtomatisCard({ narasi, sumber }) {
  const parsed = parseNarasiAdvisor(narasi);
  if (!parsed) return null;

  const isAi = sumber === "ai";

  return (
    <div className="advisor-insight-card">
      <div className="advisor-insight-head">
        <div className="advisor-insight-title-group">
          <span className="advisor-insight-icon" aria-hidden="true">
            ✦
          </span>
          <h3>{isAi ? "Penjelasan AI" : "Ringkasan Otomatis"}</h3>
        </div>
        <span className={`badge ${isAi ? "badge-biru" : "badge-hijau"}`}>
          {isAi ? "Model GenAI" : "Analisis Otomatis"}
        </span>
      </div>

      {parsed.ringkasanParagraf.length > 0 && (
        <div className="advisor-insight-summary">
          {parsed.ringkasanParagraf.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      )}

      {parsed.prioritasItems.length > 0 && (
        <div className="advisor-priority-block">
          <h4 className="advisor-sub-heading">Daftar Prioritas Restok</h4>
          <div className="advisor-priority-grid">
            {parsed.prioritasItems.map((item, idx) =>
              item.terstruktur ? (
                <div key={idx} className="advisor-priority-item">
                  <div className="advisor-priority-top">
                    <div className="advisor-priority-name">
                      <span className="advisor-rank-num">{idx + 1}</span>
                      <strong>{item.namaMenu}</strong>
                    </div>
                    <div className="advisor-priority-badges">
                      {item.status && <BadgeRisiko status={item.status} />}
                      <span className="badge badge-biru">
                        Restok +{item.jumlahRestok}
                      </span>
                    </div>
                  </div>

                  {item.metrikList.length > 0 && (
                    <div className="advisor-priority-metrics">
                      {item.metrikList.map((m, mIdx) => (
                        <span key={mIdx} className="advisor-metric-chip">
                          {m}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.alasan && (
                    <p className="advisor-priority-reason">{item.alasan}</p>
                  )}
                </div>
              ) : (
                <div key={idx} className="advisor-priority-item">
                  <p className="advisor-priority-reason" style={{ margin: 0 }}>
                    {item.teks}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {parsed.saranTeks && (
        <div className="advisor-action-callout">
          <strong>Saran Tindakan:</strong>
          <span>{parsed.saranTeks}</span>
        </div>
      )}

      {parsed.catatan && (
        <p className="advisor-insight-footnote">{parsed.catatan}</p>
      )}
    </div>
  );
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
          <div style={{ display: "grid", gap: 6, marginBottom: 10 }}>
            {DS_PANDUAN_UMKM.artiStatus.map((item) => (
              <div key={item.status}>
                <span className={item.badgeClass} style={{ marginRight: 8 }}>
                  {item.status}
                </span>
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
            <RingkasanOtomatisCard
              narasi={hasil.narasi}
              sumber={hasil.narasi_sumber}
            />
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
              <p className="catatan" style={{ margin: 0 }}>
                Tidak ada menu untuk status ini.
              </p>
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
                  </tr>
                </thead>
                <tbody>
                  {rekomendasiTersaring.map((item) => (
                    <tr key={item.menu_id}>
                      <td style={{ fontWeight: 600 }}>{item.menu_name}</td>
                      <td>
                        <BadgeRisiko status={item.risk_status} />
                      </td>
                      <td>
                        {item.predicted_3d_qty} {item.unit}
                      </td>
                      <td>
                        {item.current_stock} {item.unit}
                      </td>
                      <td>
                        {item.safety_stock} {item.unit}
                      </td>
                      <td>
                        <UsulanRestok item={item} />
                      </td>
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
