# Kontrak API AE ⇄ FS (Layanan AI Warkop Segoro 401)

> **Data simulasi.** Semua angka berasal dari data simulasi DS. Dokumentasi interaktif: `GET /docs` (Swagger UI) dan `GET /openapi.json`.

## 1. Prinsip integrasi (baca dulu)

1. **Backend FS yang memanggil layanan ini, bukan browser.** Kunci layanan (`X-API-Key`) dan kunci Gemini tidak pernah boleh sampai ke frontend.
2. **FS yang memegang riwayat penjualan.** Untuk setiap menu kirim penjualan harian (unit) **14 hari terakhir atau lebih** (maks. 400), berurutan **dari terlama ke terbaru**, elemen terakhir = penjualan pada `as_of_date` (hari yang sudah lengkap). **Hari tanpa penjualan diisi `0`, jangan dihilangkan.**
   SQL contoh: `SELECT order_date, menu_id, SUM(quantity) FROM transactions WHERE order_date BETWEEN :start AND :as_of GROUP BY order_date, menu_id` lalu isi tanggal kosong dengan 0.
3. **Model terbaik hanya aktif bila riwayat SEMUA 30 menu dikirim sekaligus** (≥ 14 hari masing-masing) lewat `/recommend`. Bila sebagian saja, layanan memakai model satu-menu yang lebih sederhana dan mengembalikan `warnings`.
4. **Stok terkini dikirim FS** (`current_stock`, bilangan bulat ≥ 0). Bila kosong, restok **tidak dihitung** (status `DATA_TIDAK_LENGKAP`, `recommended_restock: null`); tidak ada angka karangan.
5. **Respons `/recommend` adalah superset `contracts/mock_ae_response.json`** dari DS: UI yang sudah dirakit dari mock tetap bekerja. Field tambahan: `prediction_interval`, `below_forecast_demand`, `model_used`, `input_quality`, `recent_trend`, `warnings`, `skipped_items`.

## 2. Autentikasi
Bila server diset `SERVICE_API_KEY`, setiap `/api/v1/*` wajib header `X-API-Key: <kunci>` (salah/kosong → `401 unauthorized`). `/health`, `/docs`, `/openapi.json` terbuka.

## 3. Endpoint

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Status layanan, versi model, status layanan generatif (`circuit`) |
| GET | `/api/v1/model-info` | Metadata + metrik evaluasi model |
| GET | `/api/v1/catalog` | 30 menu + `safety_stock` (master menu DS) |
| POST | `/api/v1/predict` | Estimasi 3 hari **satu** menu |
| POST | `/api/v1/recommend` | **Smart Stock Advisor** semua menu (estimasi + restok + risiko) |
| POST | `/api/v1/insight` | Penjelasan **Generative AI** (validasi angka + fallback) |

### 3.1 `POST /api/v1/recommend`
```json
{
  "as_of_date": "2023-06-30",
  "data_label": "simulasi",
  "items": [
    {"menu_id": "MNU-001", "recent_daily_qty": [15,9,12,12,11,8,10,13,14,9,12,15,18,14], "current_stock": 10},
    {"menu_id": "MNU-002", "recent_daily_qty": [20,10,18,12,8,8,11,9,12,10,11,13,12,12], "current_stock": 42, "safety_stock": 20}
  ]
}
```
`safety_stock` opsional (override); bila kosong dipakai nilai master menu. Contoh lengkap 30 menu: `python scripts/demo_client.py`.

Rumus: `recommended_restock = max(0, ceil(predicted_3d_qty) + safety_stock - current_stock)`. `predicted_3d_qty` yang ditampilkan (1 desimal) adalah nilai yang dipakai pada rumus, sehingga `calculation_basis` dapat dihitung ulang.

Status risiko (sama dengan DS): `KRITIS` bila stok ≤ stok aman atau stok < estimasi 3 hari; `WASPADA` bila stok < ceil(estimasi) + stok aman; selain itu `AMAN`. (Kasus `RST-04` DS: restok 0 tetapi `KRITIS`, sesuai aturan ini.) `below_forecast_demand = stok < estimasi 3 hari` adalah indikator risiko kehabisan stok (side quest).

Respons (ringkas):
```json
{
  "status": "success", "source_mode": "ml_model", "data_label": "simulasi",
  "as_of_date": "2023-06-30", "horizon_days": 3, "horizon_dates": ["2023-07-01","2023-07-02","2023-07-03"],
  "model_info": {"name": "...", "version": "1.0.0", "tier": "tier1_all_menus", "note": "..."},
  "summary": {"total_menu": 30, "menu_kritis": 11, "menu_waspada": 7, "menu_aman": 12, "menu_data_tidak_lengkap": 0, "total_unit_restock": 706},
  "disclaimer": "...", "warnings": [], "skipped_items": [],
  "recommendations": [{
    "menu_id": "MNU-001", "menu_name": "White Kopi", "category": "Minuman Panas", "unit": "gelas", "unit_price": 5000,
    "current_stock": 10, "safety_stock": 16, "predicted_3d_qty": 36.2,
    "prediction_interval": {"low": 24.7, "high": 48.9, "coverage": 0.8},
    "daily_forecast": [{"date": "2023-07-01", "predicted_qty": 12.1}, "..."],
    "recommended_restock": 43, "risk_status": "KRITIS", "below_forecast_demand": true,
    "calculation_basis": "max(0, ceil(36.2) + 16 - 10) = 43 gelas",
    "model_used": "lgbm_store", "input_quality": "lengkap",
    "recent_trend": {"recent_7d_avg": 14.6, "prev_7d_avg": 11.3, "trend_pct": 29.1},
    "warnings": [], "data_label": "simulasi"
  }]
}
```
Catatan penting untuk UI:
* `daily_forecast` = total 3 hari dibagi rata (`daily_forecast_method`); model tidak memprediksi pola per hari.
* `prediction_interval` = kisaran 80%; tampilkan sebagai kisaran, bukan angka pasti.
* `input_quality`: `lengkap` (model penuh) · `sebagian` (satu menu) · `riwayat_pendek` (7–13 hari, tanpa interval). Ini kelengkapan **input**, bukan jaminan akurasi.
* Menu dengan riwayat < 7 hari **tidak diprediksi**: muncul di `skipped_items`, 29 menu lain tetap dihitung. Bila tidak ada satu pun menu yang memenuhi syarat → `422 insufficient_history`.
* `recommended_restock` bisa `null` (stok tidak dikirim): tampilkan "Isi stok dulu", jangan 0.

### 3.2 `POST /api/v1/predict` (satu menu)
Body: `{"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": [ ... ≥ 14 angka ...], "data_label": "simulasi"}`.
Memakai model satu-menu (rata-rata 14 hari × 3, terbaik menurut CV untuk satu menu). 7–13 hari → rata-rata sederhana tanpa interval (`input_quality: riwayat_pendek`, ada `warnings`). < 7 hari → `422 insufficient_history`.

### 3.3 `POST /api/v1/insight`
Body: `{"recommendation": <salinan utuh respons /recommend>, "kpi_summary": <opsional, mis. isi ringkasan_insight_visualisasi_warkop_segoro401.json>}`.

Perilaku:
* Angka restok/estimasi **dihitung ulang** dari rumus; bila `recommendation` diubah/tidak konsisten → `422 invalid_insight_input`.
* LLM hanya menulis ringkasan & alasan; **setiap angka pada tulisan LLM diverifikasi** terhadap data. Angka restok/estimasi/stok pada teks akhir ditulis oleh template, bukan LLM.
* Bila layanan generatif tidak dikonfigurasi / timeout / kuota habis / kunci ditolak / JSON rusak / angka menyimpang → **HTTP 200** dengan `mode: "deterministic_fallback"` dan `fallback_reason` (`llm_not_configured`, `timeout`, `quota`, `auth`, `http`, `network`, `blocked`, `empty`, `invalid_json`, `validation_failed: ...`, `circuit_open:<sebab>`).
* Hasil sukses di-cache (TTL 10 menit) untuk menghemat kuota; `cached: true` bila dari cache.
* Tampilkan `insight_text` apa adanya; tampilkan badge kecil sesuai `mode` ("Ringkasan AI" vs "Ringkasan otomatis"). Tolak/abaikan `insight` bila `validation.passed` = false.

Saran sisi FS: timeout panggilan `/insight` ≥ 15 detik (default timeout LLM server 12 detik), `/recommend` ≥ 10 detik; lakukan `GET /health` saat startup (hosting gratis bisa tidur → cold start 20–60 detik). Bila layanan AE tidak tersedia, tampilkan data terakhir yang valid dengan penanda waktu atau pesan "layanan AI sedang tidak tersedia" — kasir dan laporan omzet tidak boleh ikut gagal.

## 4. Format error (seragam)
```json
{"status": "error", "error": {"code": "validation_error", "message": "Permintaan tidak valid. Periksa kolom pada 'details'.",
  "details": [{"field": "recent_daily_qty", "message": "recent_daily_qty[1] = -2.0: kuantitas tidak boleh negatif"}]}}
```
| HTTP | `code` | Penyebab |
|---|---|---|
| 401 | `unauthorized` | `X-API-Key` salah/kosong |
| 422 | `validation_error` | Kolom hilang/salah tipe, tanggal bukan `YYYY-MM-DD` atau mustahil (`31-02-2023`), kuantitas negatif/non-angka, array kosong, `current_stock` negatif/pecahan, menu duplikat, kolom asing |
| 422 | `unknown_menu_id` | `menu_id` tidak ada di master menu (mis. `MNU-999`) |
| 422 | `insufficient_history` | Riwayat < 7 hari (semua menu pada `/recommend`) |
| 422 | `invalid_insight_input` | `recommendation` tidak lengkap/tidak konsisten, `kpi_summary` > 8000 karakter |
| 404 / 405 | `http_404` / `http_405` | Endpoint/metode salah |
| 500 | `internal_error` | Kesalahan tak terduga (tanpa detail internal) |

Kegagalan layanan **generatif** bukan error HTTP (lihat 3.3).

## 5. Pemetaan skenario DS (`contracts/ae_edge_cases.json`)
`RST-01..04` → `tests/test_advisor_and_features.py`; `ERR-01..04` → `tests/test_api.py::test_ds_invalid_payload_cases` (semua → HTTP 422).
