import api from "./api";
import { USE_MOCK } from "../config";
import { delay, unwrapList } from "./helpers";
import { MOCK_OWNER_PIN } from "./auth";
import { mockTransaksi, mockOmzetByPeriode, mockProduk } from "../data/mockData";
import { DS_INSIGHT_REFERENCE } from "../data/dsInsight";

export async function getTransaksi() {
  if (USE_MOCK) {
    await delay();
    return [...mockTransaksi];
  }
  const response = await api.get("/transaksi");
  return unwrapList(response.data);
}

export async function createTransaksi({ items, total, bayar, kembalian, payment_method = "Tunai" }) {
  if (USE_MOCK) {
    await delay(350);
    for (const item of items) {
      const produk = mockProduk.find((p) => p.menu_id === String(item.menu_id));
      if (!produk) throw new Error(`Menu ${item.nama || item.menu_id} tidak ditemukan`);
      if (produk.current_stock < item.qty) {
        throw new Error(`Stok ${produk.menu_name} tidak mencukupi (tersisa ${produk.current_stock})`);
      }
    }
    for (const item of items) {
      const produk = mockProduk.find((p) => p.menu_id === String(item.menu_id));
      produk.current_stock -= item.qty;
    }
    const trxBaru = {
      id: `TRX-${String(mockTransaksi.length + 1).padStart(3, "0")}`,
      tanggal: new Date().toISOString(),
      payment_method,
      data_label: "simulasi",
      items: items.map((i) => ({ ...i })),
      total,
      bayar,
      kembalian,
    };
    mockTransaksi.unshift(trxBaru);
    return trxBaru;
  }

  const response = await api.post("/transaksi", {
    items,
    total,
    bayar,
    kembalian,
    payment_method,
  });
  return response.data;
}

export async function resetTransaksi(pin) {
  const cleanPin = String(pin || "").trim();
  if (!cleanPin) {
    throw new Error("Masukkan PIN pemilik terlebih dahulu");
  }
  if (USE_MOCK) {
    await delay(350);
    if (cleanPin !== MOCK_OWNER_PIN) {
      throw new Error("PIN pemilik salah");
    }
    mockTransaksi.length = 0;
    return { status: "success", message: "Histori transaksi berhasil direset" };
  }
  const response = await api.post("/transaksi/reset", { pin: cleanPin });
  return response.data;
}

export async function deleteTransaksi(id, pin) {
  const targetId = String(id || "").trim();
  const cleanPin = String(pin || "").trim();
  if (!targetId) {
    throw new Error("ID transaksi tidak valid");
  }
  if (!cleanPin) {
    throw new Error("Masukkan PIN pemilik terlebih dahulu");
  }
  if (USE_MOCK) {
    await delay(300);
    if (cleanPin !== MOCK_OWNER_PIN) {
      throw new Error("PIN pemilik salah");
    }
    const idx = mockTransaksi.findIndex((t) => t.id === targetId);
    if (idx === -1) {
      throw new Error("Transaksi tidak ditemukan");
    }
    mockTransaksi.splice(idx, 1);
    return { status: "success", message: `Transaksi ${targetId} berhasil dihapus`, deleted_id: targetId };
  }
  const response = await api.delete(`/transaksi/${encodeURIComponent(targetId)}`, {
    data: { pin: cleanPin },
  });
  return response.data;
}

export async function getOmzet(periode = "harian", menuId = "") {
  if (USE_MOCK) {
    await delay();
    const base = mockOmzetByPeriode[periode] || mockOmzetByPeriode.harian;
    if (!menuId) return base;
    const produk = mockProduk.find((p) => String(p.menu_id) === String(menuId));
    const scale = produk ? 0.12 : 0.1;
    return {
      ...base,
      menu_id: menuId,
      data: (base.data || []).map((d) => ({
        ...d,
        omzet: Math.round((Number(d.omzet) || 0) * scale),
      })),
    };
  }
  const params = menuId ? { periode, menu_id: menuId } : { periode };
  const response = await api.get("/laporan/omzet", { params });
  const payload = response.data || {};
  return {
    ...payload,
    data: Array.isArray(payload.data)
      ? payload.data.map((d) => ({
          ...d,
          tipe: d.tipe === "aktual" ? "historis" : d.tipe || "historis",
        }))
      : [],
  };
}

export async function getAnalitik() {
  if (USE_MOCK) {
    await delay(250);
    return DS_INSIGHT_REFERENCE;
  }
  const response = await api.get("/laporan/analitik");
  return response.data;
}
