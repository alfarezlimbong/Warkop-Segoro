import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { formatRupiah, formatTanggalPendek } from "../utils/format";

export default function OmzetChart({ data }) {
  // Posisi hari historis terakhir, supaya garis prediksi "nyambung" dari situ
  const indexTerakhirHistoris = data.map((d) => d.tipe).lastIndexOf("historis");

  const dataGrafik = data.map((d, i) => ({
    tanggal: d.tanggal,
    historis: d.tipe === "historis" ? d.omzet : null,
    prediksi: (d.tipe === "prediksi" || i === indexTerakhirHistoris) ? d.omzet : null,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={dataGrafik} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e1d6" />
        <XAxis dataKey="tanggal" tickFormatter={formatTanggalPendek} stroke="#666e60" fontSize={12} />
        <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}rb`} stroke="#666e60" fontSize={12} width={54} />
        <Tooltip
          formatter={(nilai) => formatRupiah(nilai)}
          labelFormatter={formatTanggalPendek}
          contentStyle={{ borderRadius: 10, borderColor: "#e5e1d6" }}
        />
        <Legend />
        <Line type="monotone" dataKey="historis" name="Historis" stroke="#687c52" strokeWidth={2.5} dot={{ r: 3 }} />
        <Line
          type="monotone"
          dataKey="prediksi"
          name="Prediksi"
          stroke="#c5834b"
          strokeWidth={2.5}
          strokeDasharray="6 4"
          dot={{ r: 3 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
