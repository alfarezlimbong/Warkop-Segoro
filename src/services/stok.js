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
  const id = String(menuId || "").trim();
  const qty = Number(jumlah);
  if (!id) throw new Error("Pilih menu terlebih dahulu");
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error("Jumlah stok masuk harus bilangan bulat lebih dari 0");
  }

  if (USE_MOCK) {
    await delay(300);
    const p = mockProduk.find((item) => String(item.menu_id) === id);
    if (!p) throw new Error("Menu tidak ditemukan");
    p.current_stock += qty;
    return normalizeProduk(p);
  }

  const response = await api.post("/stok/masuk", { menu_id: id, jumlah: qty });
  return response.data;
}

function validasiPayloadProduk({ nama, kategori, harga, stok, stok_aman, satuan }) {
  const cleanNama = String(nama || "").trim();
  const cleanKategori = String(kategori || "").trim() || "Minuman Panas";
  const cleanSatuan = String(satuan || "").trim() || "gelas";
  const numHarga = Number(harga);
  const numStok = Number(stok ?? 0);
  const numStokAman = Number(stok_aman ?? 5);

  if (!cleanNama) throw new Error("Nama menu wajib diisi");
  if (!Number.isFinite(numHarga) || numHarga < 500) {
    throw new Error("Harga menu minimal Rp 500");
  }
  if (!Number.isInteger(numStok) || numStok < 0) {
    throw new Error("Stok harus bilangan bulat >= 0");
  }
  if (!Number.isInteger(numStokAman) || numStokAman < 0) {
    throw new Error("Batas stok aman harus bilangan bulat >= 0");
  }

  return {
    cleanNama,
    cleanKategori,
    cleanSatuan,
    numHarga,
    numStok,
    numStokAman,
  };
}

export async function createProduk(payload) {
  const {
    cleanNama,
    cleanKategori,
    cleanSatuan,
    numHarga,
    numStok,
    numStokAman,
  } = validasiPayloadProduk(payload);

  if (USE_MOCK) {
    await delay(350);
    const exists = mockProduk.some(
      (item) => item.menu_name.toLowerCase() === cleanNama.toLowerCase()
    );
    if (exists) {
      throw new Error(`Menu "${cleanNama}" sudah terdaftar`);
    }
    const maxNum = mockProduk.reduce((acc, item) => {
      const n = Number(String(item.menu_id).replace(/\D/g, "")) || 0;
      return Math.max(acc, n);
    }, mockProduk.length);
    const itemBaru = {
      menu_id: `MNU-${String(maxNum + 1).padStart(3, "0")}`,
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

export async function updateProduk(menuId, payload) {
  const id = String(menuId || "").trim();
  if (!id) throw new Error("ID menu tidak valid");

  const {
    cleanNama,
    cleanKategori,
    cleanSatuan,
    numHarga,
    numStok,
    numStokAman,
  } = validasiPayloadProduk(payload);

  if (USE_MOCK) {
    await delay(300);
    const target = mockProduk.find((item) => String(item.menu_id) === id);
    if (!target) throw new Error("Menu tidak ditemukan");

    const duplicate = mockProduk.some(
      (item) =>
        String(item.menu_id) !== id &&
        item.menu_name.toLowerCase() === cleanNama.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Menu "${cleanNama}" sudah terdaftar`);
    }

    target.menu_name = cleanNama;
    target.category = cleanKategori;
    target.unit = cleanSatuan;
    target.unit_price = numHarga;
    target.current_stock = numStok;
    target.safety_stock = numStokAman;

    return normalizeProduk(target);
  }

  const response = await api.put(`/menus/${encodeURIComponent(id)}`, {
    nama: cleanNama,
    kategori: cleanKategori,
    harga: numHarga,
    stok: numStok,
    stok_aman: numStokAman,
    satuan: cleanSatuan,
  });
  return normalizeProduk(response.data?.data || response.data);
}

export async function deleteProduk(menuId) {
  const id = String(menuId || "").trim();
  if (!id) throw new Error("ID menu tidak valid");

  if (USE_MOCK) {
    await delay(250);
    const idx = mockProduk.findIndex((item) => String(item.menu_id) === id);
    if (idx === -1) throw new Error("Menu tidak ditemukan");
    const [removed] = mockProduk.splice(idx, 1);
    return {
      success: true,
      deleted_id: id,
      message: `Menu "${removed.menu_name}" berhasil dihapus.`,
    };
  }

  const response = await api.delete(`/menus/${encodeURIComponent(id)}`);
  return response.data;
}
