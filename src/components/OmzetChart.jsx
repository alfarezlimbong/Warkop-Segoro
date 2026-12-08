import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { formatRupiah, formatTanggalPendek } from "../utils/format";

function renderTitikHistoris(maxOmzet) {
  return function TitikHistoris(props) {
    const { cx, cy, value, index } = props;
    if (cx == null || cy == null || value == null) return null;
    const isPeak = maxOmzet > 0 && Number(value) === maxOmzet;
    if (isPeak) {
      return (
        <g key={`hist-peak-${index}`}>
          <circle cx={cx} cy={cy} r={8} fill="#f59e0b" fillOpacity={0.28} />
          <circle cx={cx} cy={cy} r={5.5} fill="#14532d" stroke="#f59e0b" strokeWidth={2.5} />
        </g>
      );
    }
    return (
      <circle
        key={`hist-${index}`}
        cx={cx}
        cy={cy}
        r={3.5}
        fill="#15803d"
        stroke="#ffffff"
        strokeWidth={1.5}
      />
    );
  };
}

function renderTitikPrediksi(maxOmzet) {
  return function TitikPrediksi(props) {
    const { cx, cy, value, index, payload } = props;
    if (cx == null || cy == null || value == null) return null;
    // Titik sambung dari hari historis terakhir tidak perlu menimpa titik historis
    if (payload?.tipe === "historis") return null;
    const isPeak = maxOmzet > 0 && Number(value) === maxOmzet;
    if (isPeak) {
      return (
        <g key={`pred-peak-${index}`}>
          <circle cx={cx} cy={cy} r={8} fill="#f59e0b" fillOpacity={0.28} />
          <circle cx={cx} cy={cy} r={5.5} fill="#1d4ed8" stroke="#f59e0b" strokeWidth={2.5} />
        </g>
      );
    }
    return (
      <circle
        key={`pred-${index}`}
        cx={cx}
        cy={cy}
        r={4}
        fill="#ffffff"
        stroke="#2563eb"
        strokeWidth={2.2}
      />
    );
  };
}

export default function OmzetChart({ data }) {
  // Posisi hari historis terakhir, supaya garis prediksi "nyambung" dari situ
  const indexTerakhirHistoris = data.map((d) => d.tipe).lastIndexOf("historis");

  const maxOmzet = data.reduce((max, d) => Math.max(max, Number(d.omzet) || 0), 0);
  const puncakItem = maxOmzet > 0 ? data.find((d) => Number(d.omzet) === maxOmzet) : null;

  const dataGrafik = data.map((d, i) => ({
    tanggal: d.tanggal,
    tipe: d.tipe,
    historis: d.tipe === "historis" ? d.omzet : null,
    prediksi: d.tipe === "prediksi" || i === indexTerakhirHistoris ? d.omzet : null,
  }));

  return (
    <div>
      <div className="chart-legend-bar" aria-label="Keterangan grafik tren omzet">
        <span className="chart-legend-item">
          <span className="legend-line legend-line-real" />
          Realitas (Historis)
        </span>
        <span className="chart-legend-item">
          <span className="legend-line legend-line-pred" />
          Prediksi
        </span>
        {puncakItem && (
          <span className="chart-legend-item chart-legend-peak">
            <span className="legend-dot-peak" />
            Tertinggi: {formatTanggalPendek(puncakItem.tanggal)} ({formatRupiah(puncakItem.omzet)})
          </span>
        )}
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={dataGrafik} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
          <XAxis dataKey="tanggal" tickFormatter={formatTanggalPendek} stroke="#666e60" fontSize={12} />
          <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}rb`} stroke="#666e60" fontSize={12} width={54} />
          <Tooltip
            formatter={(nilai, nama) => [formatRupiah(nilai), nama]}
            labelFormatter={formatTanggalPendek}
            contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }}
          />
          <Line
            type="monotone"
            dataKey="historis"
            name="Realitas (Historis)"
            stroke="#15803d"
            strokeWidth={3}
            dot={renderTitikHistoris(maxOmzet)}
            activeDot={{ r: 6, fill: "#14532d", stroke: "#ffffff", strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="prediksi"
            name="Prediksi"
            stroke="#2563eb"
            strokeWidth={2.75}
            strokeDasharray="6 4"
            dot={renderTitikPrediksi(maxOmzet)}
            activeDot={{ r: 6, fill: "#2563eb", stroke: "#ffffff", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
