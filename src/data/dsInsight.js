// Kontrak referensi analitik & panduan UMKM dari repo Data Science (Luth06/segoro401-data-science)
// Sumber: contracts/ringkasan_insight_visualisasi_warkop_segoro401.json & docs/panduan_interpretasi_umkm.md

export const JAM_SIBUK_SIMULASI_DS = [
  { jam: "06:00", jumlah_transaksi: 1690, total_omzet: 16500000 },
  { jam: "07:00", jumlah_transaksi: 2950, total_omzet: 28900000 },
  { jam: "08:00", jumlah_transaksi: 3820, total_omzet: 37600000 },
  { jam: "09:00", jumlah_transaksi: 4190, total_omzet: 41300000 },
  { jam: "10:00", jumlah_transaksi: 4510, total_omzet: 44600000 },
  { jam: "11:00", jumlah_transaksi: 3980, total_omzet: 39200000 },
  { jam: "12:00", jumlah_transaksi: 3340, total_omzet: 33000000 },
  { jam: "13:00", jumlah_transaksi: 3010, total_omzet: 29700000 },
  { jam: "14:00", jumlah_transaksi: 2860, total_omzet: 28100000 },
  { jam: "15:00", jumlah_transaksi: 2790, total_omzet: 27400000 },
  { jam: "16:00", jumlah_transaksi: 2680, total_omzet: 26300000 },
  { jam: "17:00", jumlah_transaksi: 2490, total_omzet: 24500000 },
  { jam: "18:00", jumlah_transaksi: 2140, total_omzet: 21100000 },
  { jam: "19:00", jumlah_transaksi: 1790, total_omzet: 17600000 },
  { jam: "20:00", jumlah_transaksi: 1171, total_omzet: 11999000 },
];

export const DS_INSIGHT_REFERENCE = {
  status: "success",
  is_simulasi: true,
  kategori_sumber: "referensi_ds",
  jam_sibuk_sumber: "referensi_ds",
  weekend_sumber: "referensi_ds",
  data_label: "simulasi",
  periode: {
    start: "2023-01-01",
    end: "2023-06-30",
    total_days: 181,
  },
  kpi_referensi_ds: {
    total_omzet_idr: 427799000,
    rata_omzet_harian_idr: 2363530.0,
    total_porsi: 65558,
    total_transaksi_item: 43411,
    jumlah_menu: 30,
  },
  kategori_teratas: [
    { category: "Minuman Dingin", total_omzet: 253059000, persen_omzet: 59.2, total_qty: 42407 },
    { category: "Minuman Panas", total_omzet: 75555000, persen_omzet: 17.7, total_qty: 15111 },
    { category: "Mie Instan", total_omzet: 64020000, persen_omzet: 15.0, total_qty: 5335 },
    { category: "Nasi Segoro", total_omzet: 35165000, persen_omzet: 8.2, total_qty: 2705 },
  ],
  top_5_menu_omzet: [
    { menu_id: "MNU-030", menu_name: "Nasi Lodeh Telur Tempe", category: "Nasi Segoro", total_omzet: 35165000, persen_omzet: 8.22, total_qty: 2705 },
    { menu_id: "MNU-029", menu_name: "Mi Kuah Telur", category: "Mie Instan", total_omzet: 34896000, persen_omzet: 8.16, total_qty: 2908 },
    { menu_id: "MNU-028", menu_name: "Mi Goreng Telur", category: "Mie Instan", total_omzet: 29124000, persen_omzet: 6.81, total_qty: 2427 },
    { menu_id: "MNU-021", menu_name: "Hemaviton Susu", category: "Minuman Dingin", total_omzet: 19439000, persen_omzet: 4.54, total_qty: 2777 },
    { menu_id: "MNU-016", menu_name: "Milo", category: "Minuman Dingin", total_omzet: 19145000, persen_omzet: 4.48, total_qty: 2735 },
  ],
  jam_sibuk_distribusi: JAM_SIBUK_SIMULASI_DS,
  pola_waktu: {
    rasio_weekend_vs_weekday: 0.98,
    jam_sibuk_simulasi: "10:00",
    catatan_keterbatasan_jam:
      "Data simulasi cabang terpilih merekam pukul 06:00-20:59 (data mentah 3 cabang 06:00-20:59), belum mencerminkan jam ramai malam hari riil Warkop Segoro 401.",
  },
  stabilitas_permintaan: {
    paling_fluktuatif: { menu_id: "MNU-013", menu_name: "Drink Beng-Beng", cv: 0.657 },
    paling_stabil: { menu_id: "MNU-028", menu_name: "Mi Goreng Telur", cv: 0.405 },
  },
};

export const DS_PANDUAN_UMKM = {
  judul: "Panduan Membaca Laporan & Saran Stok Pintar",
  rumus: "Saran Restok = max(0, Pembulatan Ke Atas(Perkiraan 3 Hari) + Stok Cadangan Aman - Sisa Stok Sekarang)",
  modeSimulasi: [
    "Selama demonstrasi awal, aplikasi menampilkan tanda SIMULASI pada dasbor dan laporan.",
    "Angka penjualan adaptasi 30 menu Warkop Segoro 401 memakai pola jam dataset publik 06.00-20.59 (belum mencakup jam ramai malam & HPP).",
    "Setelah aplikasi kasir dipakai mencatat transaksi nyata 2-4 minggu, grafik dan saran stok akan mengikuti penjualan aktual warung.",
  ],
  artiStatus: [
    {
      status: "KRITIS",
      badgeClass: "badge badge-merah",
      keterangan: "Sisa stok sudah menyentuh batas cadangan aman atau lebih sedikit dari perkiraan 3 hari. Segera belanja ulang.",
    },
    {
      status: "WASPADA",
      badgeClass: "badge badge-kuning",
      keterangan: "Stok cukup untuk 3 hari, namun mulai mendekati batas cadangan aman. Siapkan rencana belanja.",
    },
    {
      status: "AMAN",
      badgeClass: "badge badge-hijau",
      keterangan: "Stok mencukupi kebutuhan 3 hari beserta cadangan amannya (Saran Restok = 0).",
    },
  ],
  catatanPenting: [
    "Gunakan saran restok sebagai patokan bantu dan tetap sesuaikan dengan kondisi lapangan (cuaca, acara sekitar, hari libur).",
    "Selama label Data Simulasi masih aktif, jangan jadikan angka saran restok sebagai dasar belanja bahan baku sungguhan.",
  ],
};
