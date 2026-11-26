import api from "./api";
import { USE_MOCK } from "../config";
import { delay } from "./helpers";
import { mockProduk } from "../data/mockData";

export async function getProduk() {
  if (USE_MOCK) {
    await delay();
    return mockProduk.map((p) => ({ ...p })); // kirim SALINAN
  }
  const response = await api.get("/produk");
  return response.data;
}

export async function tambahStok(produkId, jumlah) {
  if (USE_MOCK) {
    await delay(400);
    const p = mockProduk.find((item) => item.id === produkId);
    if (!p) throw new Error("Menu tidak ditemukan");
    p.stok += jumlah;
    return { ...p };
  }
  const response = await api.post("/stok/masuk", { produk_id: produkId, jumlah });
  return response.data;
}