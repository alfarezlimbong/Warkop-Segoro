# Laporan Pengujian Modul AI (AE)

**Status eksekusi otomatis:** `pytest` → **92 lulus, 0 gagal** (≈15 detik, tanpa jaringan: layanan Gemini disimulasikan dengan transport tiruan).
Perintah: `pytest -v`. Seluruh data = **simulasi**.

## A. Pemetaan ke Rencana Pengujian PDF (Bagian F)

| Fitur yang diuji (PDF) | Cara uji | Hasil yang diharapkan (PDF) | Tes otomatis | Status |
|---|---|---|---|---|
| **Model prediksi permintaan per menu** | Data uji kronologis; dua model/konfigurasi, hitung MAE/RMSE | Perbandingan metrik & keputusan tercatat; prediksi tidak negatif, ada satuan & horizon | `training/train.py` → `models/metrics.json`, `docs/model_report.md`; `test_forecaster.py::test_predictions_non_negative_and_sane`, `test_train_serve_parity_tier1`, `test_history_longer_than_14_days_gives_identical_result`; `test_api.py::test_predict_ok` (satuan, `horizon_dates`) | ✅ |
| **Smart Stock Advisor** | Stok > permintaan, stok kurang, stok nol, stok aman berbeda | Restok ≥ 0, mengikuti rumus & parameter; angka dapat ditelusuri | `test_advisor_and_features.py::test_restock_cases_from_ds_edge_cases` (RST-01..04), `test_advisor_matches_every_row_of_ds_mock` (30 baris), `test_restock_property_never_negative_and_matches_formula`, `test_stock_zero_with_demand_is_critical_and_restocks_full_need`; `test_api.py::test_recommend_stock_edge_cases`, `test_recommend_numbers_are_traceable_and_consistent` | ✅ |
| **Validasi input & data kosong** | Tanpa menu/tanggal, kuantitas negatif, format tanggal salah, riwayat kosong | Ditolak dengan kode & pesan jelas; tidak ada prediksi palsu | `test_api.py::test_ds_invalid_payload_cases` (ERR-01..04 → 422), `test_predict_error_messages_are_specific`, `test_recommend_validation_errors`, `test_recommend_missing_stock_gives_no_invented_number`; `test_forecaster.py::test_too_short_history_rejected` | ✅ |
| **Generative AI Business Insight** | Hasil numerik contoh + uji prompt; cocokkan angka penjelasan dengan JSON; uji respons tak valid | Narasi Indonesia relevan, tidak mengubah angka; respons tak sesuai ditolak/diganti template | `test_insight.py::test_genai_happy_path_numbers_come_from_data`, `test_bad_llm_output_is_rejected_and_replaced_by_fallback` (angka karangan, ID menu salah, JSON rusak), `test_digits_injected_via_menu_name_cannot_launder_numbers`, `test_check_numbers_allows_rounding_but_not_new_numbers`, `test_inconsistent_recommendation_is_rejected`, `test_fallback_passes_same_validator_in_all_situations` | ✅ (LLM tiruan **dan** Gemini live, lihat bagian C) |
| **Kegagalan layanan AI & integrasi frontend** | Timeout, gagal DNS, kuota habis, FastAPI tidak tersedia | Kasir tetap berfungsi; hasil AI mendapat pesan/fallback; tidak ada API key di frontend | `test_insight.py::test_real_timeout_falls_back`, `test_gemini_network_and_timeout_errors` (DNS/timeout), `test_gemini_http_errors_are_classified` (429, 403, 5xx), `test_quota_exhaustion_opens_circuit_immediately_with_long_cooldown`, `test_transport_failures_open_circuit_then_recover`, `test_endpoint_returns_200_with_fallback_when_llm_down`, `test_endpoint_end_to_end_through_real_gemini_client_never_leaks_key` | ✅ sisi AE · ⏳ sisi FS (UI) |
| **Integrasi DS** (agregasi/kontrak data) | Impor CSV bersih, cocokkan angka | Angka konsisten | `test_target_is_sum_of_next_three_days_and_matches_ds`, `test_recommend_contract_is_superset_of_ds_mock`, `test_endpoint_accepts_ds_mock_directly` | ✅ |
| **Uji end-to-end & demo pemilik** | Transaksi → laporan → Smart Stock Advisor, di browser; umpan balik keterbacaan | Alur utama berjalan; feedback UMKM terdokumentasi | `scripts/demo_client.py` terhadap server nyata (uvicorn) — lulus: `/health`, `/docs`, `/recommend`, `/insight` | ⏳ butuh FS + PIC UMKM |

## B. Pengujian tambahan (kualitas model & keamanan)

| Aspek | Tes | Yang dibuktikan |
|---|---|---|
| Anti-kebocoran fitur | `test_features_are_causal` | Mengubah data setelah hari *t* tidak mengubah fitur hari ≤ *t* |
| Train/serve skew | `test_train_serve_parity_tier1` | Prediksi lewat jalur API (riwayat 14 hari) identik dengan prediksi pada fitur dari seluruh deret |
| Determinisme | `test_recommend_is_deterministic`; training deterministik (seed tetap, `n_jobs=1`) | Input sama → keluaran sama |
| Autentikasi | `test_api_key_enforced_when_configured` | 401 tanpa/salah kunci; `/health` terbuka |
| Kebocoran rahasia | `test_gemini_request_shape_and_key_handling`, `test_endpoint_end_to_end_through_real_gemini_client_never_leaks_key` | Kunci hanya di header, tidak di URL/respons/health/openapi/pesan error |
| Cache & kuota | `test_genai_result_is_cached`, `test_bad_output_does_not_open_circuit` | Panggilan sama tidak menghabiskan kuota; keluaran buruk tidak mematikan sirkuit |
| Kontrak mock DS | `test_recommend_contract_is_superset_of_ds_mock` | Semua key & tipe pada mock DS ada di respons nyata (UI FS dari mock tetap jalan) |

## C. Yang BELUM diuji (jujur)

1. ~~Layanan Gemini sungguhan~~ → **SUDAH diuji live (6 Des 2026)**, lihat bagian D.
2. **Docker build & deploy online.** Docker tidak terpasang di mesin pengembang; isi image disimulasikan (hanya file `app/`, `models/`, master menu → aplikasi start, `/health`, `/predict`, `/catalog` lulus). `docker build` belum dijalankan.
3. **Integrasi dengan backend/frontend FS** dan uji lintas perangkat.
4. **Beban/konkurensi** (hanya uji fungsional; model kecil & cepat, tetapi belum diukur di hosting gratis).
5. **Umpan balik pemilik UMKM** tentang keterbacaan rekomendasi (lihat `form_feedback_demo_umkm.md` di repo DS).
6. **Validasi kualitas narasi Gemini** (bahasa, kegunaan) oleh manusia — validator hanya memeriksa angka dan struktur.

## D. Uji live Gemini (manual, 6 Des 2026, server uvicorn nyata + `scripts/demo_client.py`)

| Skenario | Hasil |
|---|---|
| Panggilan langsung ke `gemini-3.5-flash-lite` dengan key jenis baru (`AQ.…`) lewat header `x-goog-api-key` | HTTP 200, model menjawab. Header diterima untuk key jenis baru. |
| `/recommend` (30 menu, tier 1) → `/insight` | `mode: genai`, `validation.passed: true`, latensi ±2,3 detik. Seluruh angka restok pada teks berasal dari data sistem. |
| Panggilan `/insight` identik kedua kali | Dari cache (`latency_ms` 2). |
| Tanpa header `X-API-Key` | HTTP 401. |
| Key Gemini palsu (kegagalan nyata dari Google) | HTTP 200 dengan `mode: deterministic_fallback`, `fallback_reason: auth`, sirkuit `open` (cooldown 300 s), aplikasi tidak error. |
| Kebocoran rahasia | 0 kemunculan key (Gemini maupun layanan) di log server. |

Catatan kualitas narasi (penilaian manual): bahasa Indonesia wajar dan alasan sesuai data; masih ada kalimat kaku seperti "tren 7 hari sebesar -1,9%". Ringkasan tidak selalu memuat KPI penjualan historis meski tersedia. Hasil ini satu contoh, bukan evaluasi sistematis.
