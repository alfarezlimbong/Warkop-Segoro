// Menunda sebentar, untuk meniru waktu tunggu server asli
export const delay = (ms = 500) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function ambilPesanError(err) {
  return err.response?.data?.message || err.message || "Terjadi kesalahan";
}

// Membuka pembungkus array dari API ({ data: [...] }, { items: [...] }, { menus: [...] }, atau array langsung)
export function unwrapList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.menus)) return payload.menus;
  return [];
}

// Menyamakan format item menu dari kontrak DS (menu_id, menu_name, ...) maupun alias backend
export function normalizeProduk(item) {
  return {
    menu_id: String(item.menu_id ?? item.id ?? ""),
    menu_name: item.menu_name ?? item.nama ?? "",
    category: item.category ?? item.kategori ?? "Lainnya",
    unit: item.unit ?? item.satuan ?? "unit",
    unit_price: Number(item.unit_price ?? item.harga ?? 0),
    current_stock: Number(item.current_stock ?? item.stock ?? item.stok ?? 0),
    safety_stock: Number(item.safety_stock ?? item.stok_aman ?? 0),
    data_label: item.data_label ?? "simulasi",
  };
}

// Menyamakan respons Smart Stock Advisor dari kontrak DS/AE (mock_ae_response.json) maupun format ringkas
export function normalizeAdvisor(payload) {
  const rawList = Array.isArray(payload?.recommendations)
    ? payload.recommendations
    : Array.isArray(payload?.items)
      ? payload.items
      : [];

  const recommendations = rawList.map((item) => ({
    menu_id: String(item.menu_id ?? item.produk_id ?? ""),
    menu_name: item.menu_name ?? item.nama ?? "",
    category: item.category ?? item.kategori ?? "",
    unit: item.unit ?? item.satuan ?? "unit",
    unit_price: Number(item.unit_price ?? item.harga ?? 0),
    current_stock: item.current_stock ?? item.stok_tersedia ?? 0,
    safety_stock: item.safety_stock ?? item.stok_aman ?? 0,
    predicted_3d_qty: item.predicted_3d_qty ?? item.estimasi_permintaan ?? 0,
    recommended_restock: item.recommended_restock ?? item.usulan_restok ?? null,
    risk_status: item.risk_status ?? null,
    calculation_basis: item.calculation_basis ?? null,
    data_label: item.data_label ?? payload?.data_label ?? "simulasi",
  }));

  return {
    ...payload,
    is_simulasi: payload?.is_simulasi ?? payload?.data_label === "simulasi",
    horizon_days: payload?.horizon_days ?? payload?.horizon_hari ?? 3,
    narasi_sumber: payload?.narasi_sumber ?? "template",
    narasi: payload?.narasi ?? payload?.business_insight ?? "",
    recommendations,
  };
}
