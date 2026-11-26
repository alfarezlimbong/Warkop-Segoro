import { useEffect, useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { getProduk, tambahStok } from "../services/stok";
import { ambilPesanError } from "../services/helpers";

function statusStok(p) {
  if (p.stok === 0) return { teks: "Habis", kelas: "badge badge-merah" };
  if (p.stok < p.stok_aman) return { teks: "Menipis", kelas: "badge badge-kuning" };
  return { teks: "Aman", kelas: "badge badge-hijau" };
}

export default function Stok() {
  const [produk, setProduk] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [produkId, setProdukId] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState(null); // { tipe: "ok" | "error", teks: "..." }

  useEffect(() => {
    getProduk()
      .then((data) => setProduk(data))
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const qty = Number(jumlah);

    if (!produkId) {
      setPesan({ tipe: "error", teks: "Pilih menu terlebih dahulu." });
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setPesan({ tipe: "error", teks: "Jumlah harus bilangan bulat lebih dari 0." });
      return;
    }

    setMenyimpan(true);
    try {
      await tambahStok(Number(produkId), qty);
      setProduk(await getProduk()); // ambil ulang agar angka terbaru tampil
      setPesan({ tipe: "ok", teks: "Stok berhasil ditambahkan." });
      setJumlah("");
    } catch (err) {
      setPesan({ tipe: "error", teks: ambilPesanError(err) });
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <Layout title="Manajemen Stok">
      <form onSubmit={handleSubmit} className="form-baris">
        <select value={produkId} onChange={(e) => setProdukId(e.target.value)}>
          <option value="">-- Pilih menu --</option>
          {produk.map((p) => (
            <option key={p.id} value={p.id}>{p.nama}</option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          placeholder="Jumlah masuk"
          value={jumlah}
          onChange={(e) => setJumlah(e.target.value)}
        />
        <button type="submit" disabled={menyimpan}>
          {menyimpan ? "Menyimpan..." : "Tambah Stok"}
        </button>
      </form>

      {pesan && (
        <p className={pesan.tipe === "ok" ? "pesan-ok" : "pesan-error"}>{pesan.teks}</p>
      )}

      {loading && <Skeleton baris={4} />}
      {error && <p className="pesan-error">{error}</p>}

      {!loading && !error && (
        <table>
          <thead>
            <tr><th>Menu</th><th>Stok</th><th>Stok aman</th><th>Status</th></tr>
          </thead>
          <tbody>
            {produk.map((p) => {
              const status = statusStok(p);
              return (
                <tr key={p.id}>
                  <td>{p.nama}</td>
                  <td>{p.stok} {p.satuan}</td>
                  <td>{p.stok_aman} {p.satuan}</td>
                  <td><span className={status.kelas}>{status.teks}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Layout>
  );
}