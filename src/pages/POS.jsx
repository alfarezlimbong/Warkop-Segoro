import { useEffect, useState } from "react";
import { getProduk } from "../services/stok";

export default function POS() {
  const [produk, setProduk] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProduk().then((data) => {
      setProduk(data);
      setLoading(false);
    });
  }, []);

  if (loading) return <p>Memuat menu...</p>;

  return (
    <div>
      <h1>Kasir (POS)</h1>
      <ul>
        {produk.map((p) => (
          <li key={p.id}>
            {p.nama} - Rp{p.harga.toLocaleString("id-ID")} (stok: {p.stok})
          </li>
        ))}
      </ul>
    </div>
  );
}