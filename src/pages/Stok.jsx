import { useEffect, useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { useToast } from "../components/toastContext";
import { getProduk, tambahStok } from "../services/stok";
import { ambilPesanError } from "../services/helpers";

function statusStok(p) {
  if (p.current_stock === 0) return { teks: "Habis", kelas: "badge badge-merah" };
  if (p.current_stock < p.safety_stock) return { teks: "Menipis", kelas: "badge badge-kuning" };
  return { teks: "Aman", kelas: "badge badge-hijau" };
}

export default function Stok() {
  const [produk, setProduk] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [produkId, setProdukId] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const [cari, setCari] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");

  const { showToast } = useToast();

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
      showToast("Pilih menu terlebih dahulu.", "warning");
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      showToast("Jumlah harus bilangan bulat lebih dari 0.", "warning");
      return;
    }

    setMenyimpan(true);
    try {
      await tambahStok(produkId, qty);
      setProduk(await getProduk());
      showToast(`Stok berhasil ditambahkan (+${qty}).`, "success");
      setJumlah("");
    } catch (err) {
      showToast(ambilPesanError(err), "error");
    } finally {
      setMenyimpan(false);
    }
  }

  const kategoriList = ["Semua", ...new Set(produk.map((p) => p.category))];
  const produkTersaring = produk.filter((p) => {
    const cocokKategori = kategoriAktif === "Semua" || p.category === kategoriAktif;
    const cocokCari = p.menu_name.toLowerCase().includes(cari.trim().toLowerCase());
    return cocokKategori && cocokCari;
  });

  const jumlahHabis = produk.filter((p) => p.current_stock === 0).length;
  const jumlahMenipis = produk.filter((p) => p.current_stock > 0 && p.current_stock < p.safety_stock).length;
  const jumlahAman = produk.length - jumlahHabis - jumlahMenipis;
  const semuaAman = produk.length > 0 && jumlahHabis === 0 && jumlahMenipis === 0;
  const kelasMenipis =
    jumlahMenipis >= 5 ? "kartu-status-tinggi" : jumlahMenipis >= 1 ? "kartu-status-waspada" : "";
  const kelasHabis =
    jumlahHabis >= 3 ? "kartu-status-kritis" : jumlahHabis >= 1 ? "kartu-status-bahaya" : "";

  return (
    <Layout
      title="Manajemen Stok"
      subtitle="Catat barang masuk dan pantau persediaan menu Warung Segoro 401"
    >
      {!loading && !error && (
        <div className="kartu-baris">
          <div className="kartu">
            <h3>Total Menu</h3>
            <p className="nilai">{produk.length}</p>
          </div>
          <div className={`kartu ${semuaAman ? "kartu-status-aman" : ""}`}>
            <h3>Aman</h3>
            <p className="nilai">{jumlahAman}</p>
          </div>
          <div className={`kartu ${kelasMenipis}`}>
            <h3>Menipis</h3>
            <p className="nilai">{jumlahMenipis}</p>
          </div>
          <div className={`kartu ${kelasHabis}`}>
            <h3>Habis</h3>
            <p className="nilai">{jumlahHabis}</p>
          </div>
        </div>
      )}

      <div className="kartu">
        <h2>Tambah Stok Masuk</h2>
        <form onSubmit={handleSubmit} className="form-baris" style={{ marginBottom: 0 }}>
          <select value={produkId} onChange={(e) => setProdukId(e.target.value)}>
            <option value="">-- Pilih menu --</option>
            {produk.map((p) => (
              <option key={p.menu_id} value={p.menu_id}>
                {p.menu_name} (stok: {p.current_stock} {p.unit})
              </option>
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
            {menyimpan ? "Menyimpan..." : "+ Tambah Stok"}
          </button>
        </form>
      </div>

      <div className="form-baris">
        <input
          type="search"
          placeholder="Cari nama menu..."
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      </div>

      <div className="chip-bar">
        {kategoriList.map((kat) => (
          <button
            key={kat}
            type="button"
            className={`chip ${kategoriAktif === kat ? "active" : ""}`}
            onClick={() => setKategoriAktif(kat)}
          >
            {kat}
          </button>
        ))}
      </div>

      {loading && <Skeleton baris={5} />}
      {error && <p className="pesan-error">{error}</p>}

      {!loading && !error && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>Kategori</th>
                <th>Stok</th>
                <th>Stok Aman</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {produkTersaring.map((p) => {
                const status = statusStok(p);
                return (
                  <tr key={p.menu_id}>
                    <td style={{ fontWeight: 600 }}>{p.menu_name}</td>
                    <td className="catatan">{p.category}</td>
                    <td>{p.current_stock} {p.unit}</td>
                    <td>{p.safety_stock} {p.unit}</td>
                    <td><span className={status.kelas}>{status.teks}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
