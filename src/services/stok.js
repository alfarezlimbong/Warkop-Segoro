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
