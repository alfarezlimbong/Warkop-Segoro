// Harga & nama menu hanya contoh. Minta daftar asli dari pemilik Warkop Segoro 401.
export const mockProduk = [
  { id: 1, nama: "Nasi Segoro",     kategori: "makanan", harga: 12000, stok: 10, stok_aman: 5,  satuan: "porsi" },
  { id: 2, nama: "Mi Instan Goreng", kategori: "makanan", harga: 8000,  stok: 40, stok_aman: 10, satuan: "bungkus" },
  { id: 3, nama: "Kopi Sachet",     kategori: "minuman", harga: 5000,  stok: 12, stok_aman: 8,  satuan: "gelas" },
  { id: 4, nama: "Es Teh Instan",   kategori: "minuman", harga: 4000,  stok: 0,  stok_aman: 6,  satuan: "gelas" },
];

export const mockTransaksi = [
  {
    id: "TRX-001",
    tanggal: "2026-11-15T10:30:00",
    items: [
      { produk_id: 2, nama: "Mi Instan Goreng", qty: 2, harga: 8000 },
      { produk_id: 3, nama: "Kopi Sachet",      qty: 1, harga: 5000 },
    ],
    total: 21000,
    bayar: 25000,
    kembalian: 4000,
  },
  {
    id: "TRX-002",
    tanggal: "2026-11-15T11:10:00",
    items: [
      { produk_id: 1, nama: "Nasi Segoro", qty: 1, harga: 12000 },
      { produk_id: 3, nama: "Kopi Sachet", qty: 1, harga: 5000 },
    ],
    total: 17000,
    bayar: 20000,
    kembalian: 3000,
  },
];

export const mockOmzet = {
  is_simulasi: true,
  data: [
    { tanggal: "2026-11-09", omzet: 410000, tipe: "historis" },
    { tanggal: "2026-11-10", omzet: 385000, tipe: "historis" },
    { tanggal: "2026-11-11", omzet: 450000, tipe: "historis" },
    { tanggal: "2026-11-12", omzet: 430000, tipe: "historis" },
    { tanggal: "2026-11-13", omzet: 520000, tipe: "historis" },
    { tanggal: "2026-11-14", omzet: 610000, tipe: "historis" },
    { tanggal: "2026-11-15", omzet: 580000, tipe: "historis" },
    { tanggal: "2026-11-16", omzet: 440000, tipe: "prediksi" },
    { tanggal: "2026-11-17", omzet: 420000, tipe: "prediksi" },
    { tanggal: "2026-11-18", omzet: 460000, tipe: "prediksi" },
  ],
};

export const mockAdvisor = {
  is_simulasi: true,
  horizon_hari: 3,
  narasi: "Contoh penjelasan: stok Es Teh Instan sedang habis, sementara permintaan 3 hari ke depan diperkirakan 15 gelas.",
  narasi_sumber: "template", // "ai" jika dibuat model generatif
  items: [
    { produk_id: 1, nama: "Nasi Segoro",      satuan: "porsi",   estimasi_permintaan: 18, stok_tersedia: 10, stok_aman: 5,  usulan_restok: 13 },
    { produk_id: 2, nama: "Mi Instan Goreng", satuan: "bungkus", estimasi_permintaan: 30, stok_tersedia: 40, stok_aman: 10, usulan_restok: 0 },
    { produk_id: 3, nama: "Kopi Sachet",      satuan: "gelas",   estimasi_permintaan: 25, stok_tersedia: 12, stok_aman: 8,  usulan_restok: 21 },
    { produk_id: 4, nama: "Es Teh Instan",    satuan: "gelas",   estimasi_permintaan: 15, stok_tersedia: 0,  stok_aman: 6,  usulan_restok: 21 },
  ],
};