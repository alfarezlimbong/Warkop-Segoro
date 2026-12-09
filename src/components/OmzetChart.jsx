import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah, formatTanggalPendek } from "../utils/format";

function formatSumbuY(nilai) {
  const n = Number(nilai) || 0;
  if (n === 0) return "0";
  if (n >= 1000000) {
    const jt = n / 1000000;
    return `${Number.isInteger(jt) ? jt : jt.toFixed(1).replace(".", ",")}jt`;
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}rb`;
  }
  return String(n);
}

function TitikHistoris(props) {
  const { cx, cy, value } = props;
  if (cx == null || cy == null || value == null) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill="#ffffff"
      stroke="#556642"
      strokeWidth={2.5}
    />
  );
}

function TitikPrediksi(props) {
  const { cx, cy, value, payload } = props;
  if (cx == null || cy == null || value == null) return null;
  if (payload?.tipe === "historis") return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill="#ffffff"
      stroke="#c5834b"
      strokeWidth={2.5}
    />
  );
}

export default function OmzetChart({ data = [], compact = false }) {
  const indexTerakhirHistoris = data.map((d) => d.tipe).lastIndexOf("historis");
  const maxOmzet = data.reduce((max, d) => Math.max(max, Number(d.omzet) || 0), 0);
  const puncakItem = maxOmzet > 0 ? data.find((d) => Number(d.omzet) === maxOmzet) : null;

  const dataGrafik = data.map((d, i) => ({
    tanggal: d.tanggal,
    tipe: d.tipe,
    historis: d.tipe === "historis" ? Number(d.omzet) : null,
    prediksi:
      d.tipe === "prediksi" || i === indexTerakhirHistoris
        ? Number(d.omzet)
        : null,
  }));

  if (dataGrafik.length === 0) {
    return (
      <p className="catatan" style={{ margin: "24px 0", textAlign: "center" }}>
        Belum ada data omzet untuk ditampilkan.
      </p>
    );
  }

  return (
    <div>
      {!compact && (
        <div className="chart-legend-bar" aria-label="Keterangan grafik tren omzet">
          <span className="chart-legend-item" style={{ color: "#3f5730" }}>
            <span className="legend-line" style={{ borderTop: "2.5px solid #556642" }} />
            Historis
          </span>
          <span className="chart-legend-item" style={{ color: "#a35d28" }}>
            <span className="legend-line" style={{ borderTop: "2.5px dashed #c5834b" }} />
            Prediksi AI
          </span>
          {puncakItem && (
            <span className="chart-legend-item chart-legend-peak">
              Tertinggi: {formatTanggalPendek(puncakItem.tanggal)} ({formatRupiah(puncakItem.omzet)})
            </span>
          )}
        </div>
      )}

      <ResponsiveContainer width="100%" height={compact ? 235 : 275}>
        <ComposedChart
          data={dataGrafik}
          margin={{ top: 12, right: 14, left: 0, bottom: 4 }}
        >
          <defs>
            <linearGradient id="sageAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93a57c" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#93a57c" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e9e5d9" vertical={false} />
          <XAxis
            dataKey="tanggal"
            tickFormatter={formatTanggalPendek}
            stroke="#666e60"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: "#e5e1d6" }}
          />
          <YAxis
            tickFormatter={formatSumbuY}
            stroke="#666e60"
            fontSize={12}
            width={48}
            tickLine={false}
            axisLine={false}
            domain={[0, "auto"]}
          />
          <Tooltip
            formatter={(nilai, nama) => [formatRupiah(nilai), nama]}
            labelFormatter={formatTanggalPendek}
            contentStyle={{
              borderRadius: 10,
              borderColor: "#e5e1d6",
              fontSize: 12.5,
            }}
          />
          <Area
            type="linear"
            dataKey="historis"
            fill="url(#sageAreaFill)"
            stroke="none"
            tooltipType="none"
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="historis"
            name="Historis"
            stroke="#556642"
            strokeWidth={2.5}
            dot={<TitikHistoris />}
            activeDot={{ r: 5.5, fill: "#556642", stroke: "#ffffff", strokeWidth: 2 }}
            connectNulls={false}
          />
          <Line
            type="linear"
            dataKey="prediksi"
            name="Prediksi AI"
            stroke="#c5834b"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            dot={<TitikPrediksi />}
            activeDot={{ r: 5.5, fill: "#c5834b", stroke: "#ffffff", strokeWidth: 2 }}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
