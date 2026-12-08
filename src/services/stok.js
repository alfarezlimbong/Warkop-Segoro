import api from "./api";
import { USE_MOCK } from "../config";
import { delay, normalizeProduk, unwrapList } from "./helpers";
import { mockProduk } from "../data/mockData";

export async function getProduk() {
  if (USE_MOCK) {
    await delay();
    return mockProduk.map((p) => normalizeProduk(p)); // kirim SALINAN
  }
  const response = await api.get("/menus");
  return unwrapList(response.data).map(normalizeProduk);
}

export async function tambahStok(menuId, jumlah) {
  const id = String(menuId);
  if (USE_MOCK) {
    await delay(400);
    const p = mockProduk.find((item) => item.menu_id === id);
    if (!p) throw new Error("Menu tidak ditemukan");
    p.current_stock += jumlah;
    return normalizeProduk(p);
  }
  const response = await api.post("/stok/masuk", { menu_id: id, jumlah });
  return response.data;
}

export async function createProduk({ nama, kategori, harga, stok, stok_aman, satuan }) {
  const cleanNama = String(nama || "").trim();
  const cleanKategori = String(kategori || "").trim() || "Minuman Panas";
  const cleanSatuan = String(satuan || "").trim() || "gelas";
  const numHarga = Number(harga);
  const numStok = Number(stok ?? 0);
  const numStokAman = Number(stok_aman ?? 5);

  if (!cleanNama) throw new Error("Nama menu wajib diisi");
  if (!Number.isFinite(numHarga) || numHarga < 0) throw new Error("Harga menu tidak valid");
  if (!Number.isInteger(numStok) || numStok < 0) throw new Error("Stok awal harus bilangan bulat >= 0");
  if (!Number.isInteger(numStokAman) || numStokAman < 0) throw new Error("Stok aman harus bilangan bulat >= 0");

  if (USE_MOCK) {
    await delay(350);
    const exists = mockProduk.some(
      (item) => item.menu_name.toLowerCase() === cleanNama.toLowerCase()
    );
    if (exists) {
      throw new Error(`Menu "${cleanNama}" sudah terdaftar`);
    }
    const nextNum = mockProduk.length + 1;
    const itemBaru = {
      menu_id: `MNU-${String(nextNum).padStart(3, "0")}`,
      menu_name: cleanNama,
      category: cleanKategori,
      unit: cleanSatuan,
      unit_price: numHarga,
      safety_stock: numStokAman,
      current_stock: numStok,
      data_label: "simulasi",
    };
    mockProduk.push(itemBaru);
    return normalizeProduk(itemBaru);
  }

  const response = await api.post("/menus", {
    nama: cleanNama,
    kategori: cleanKategori,
    harga: numHarga,
    stok: numStok,
    stok_aman: numStokAman,
    satuan: cleanSatuan,
  });
  return normalizeProduk(response.data?.data || response.data);
}
