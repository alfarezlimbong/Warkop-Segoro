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
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={dataGrafik}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="tanggal" tickFormatter={formatTanggalPendek} />
        <YAxis tickFormatter={(v) => `${v / 1000}rb`} />
        <Tooltip formatter={(nilai) => formatRupiah(nilai)} labelFormatter={formatTanggalPendek} />
        <Legend />
        <Line type="monotone" dataKey="historis" name="Historis" stroke="#1d4ed8" strokeWidth={2} />
        <Line type="monotone" dataKey="prediksi" name="Prediksi" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 4" />
      </LineChart>
    </ResponsiveContainer>
  );
}