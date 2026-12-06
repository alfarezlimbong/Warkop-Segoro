# Layanan AI — Aplikasi Kasir Pintar Warung Kopi Segoro 401 (Modul AI Engineer)

**Capstone Project Asah 2026 · Tim A26-CS253** · Bagian AE: prediksi permintaan 3 hari per menu, Smart Stock Advisor, Generative AI Business Insight, dan REST API (FastAPI).

> 👉 **Tim Full-Stack (deploy & integrasi): mulai dari [`docs/PANDUAN_FS.md`](docs/PANDUAN_FS.md)** — langkah deploy, environment variables, contoh pemanggilan dari backend, dan penanganan error. Sisa README ini adalah dokumentasi teknis AE (data, model, evaluasi).

> ⚠️ **Data simulasi.** Seluruh angka berasal dari data simulasi DS (Kaggle *Coffee Shop Sales*, `store_id = 5`, dipetakan ke 30 menu Warkop Segoro 401), **bukan** transaksi riil. Hasil hanya untuk demonstrasi MVP dan tidak boleh dijadikan dasar belanja stok riil sebelum divalidasi pemilik usaha dengan data operasional minimal 2–4 minggu.

## 1. Pengguna sasaran dan kondisi sebelum solusi
* **Pemilik Warkop Segoro 401** (PIC UMKM) yang memutuskan belanja stok; **kasir** tidak berinteraksi dengan modul ini langsung.
* **Sebelum solusi:** pencatatan pesanan di kertas (rawan salah saat ramai), omzet tidak terekam rapi, dan stok dicek manual tanpa data laju konsumsi maupun batas stok aman (wawancara 23 Okt 2026, dirangkum tim DS).
* **Dengan solusi:** pemilik membuka Smart Stock Advisor → melihat estimasi kebutuhan 3 hari per menu, usulan jumlah restok beserta dasar hitungnya, status risiko, dan penjelasan singkat berbahasa Indonesia.

## 2. Arsitektur singkat
```
Kasir → Frontend FS → Backend FS ──(X-API-Key)──► Layanan AI (repo ini, FastAPI)
                          │                          ├─ /predict   : estimasi 3 hari satu menu
                          │                          ├─ /recommend : model + Smart Stock Advisor (aturan, bukan LLM)
                          │                          └─ /insight   : narasi Gemini → validasi angka → (gagal?) fallback deterministik
                          └─ kunci API & stok tersimpan di server; frontend tidak memegang rahasia apa pun
```
Rincian kontrak untuk tim FS: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md). Swagger UI: `/docs`.

## 3. Sumber data dan izin
| Berkas | Sumber | Catatan |
|---|---|---|
| `data/simulasi_agregasi_harian_ae_warkop_segoro401.csv` | Dibuat tim DS dari *Coffee Shop Sales Dataset* (Srimathy Sivanessan, Kaggle, **CC0 Public Domain**), 181 hari × 30 menu = 5.430 baris, split kronologis 80:20 | `data_label = simulasi`; hanya untuk training/evaluasi, tidak ikut image Docker |
| `data/simulasi_master_menu_warkop_segoro401.csv` | Tim DS | 30 menu, harga, `safety_stock` (dihitung dari partisi train saja) |
| `reference_ds/` | Salinan `contracts/` repo DS (mock respons, edge case, KPI) | Dipakai sebagai kontrak uji |

Repo DS: https://github.com/Luth06/segoro401-data-science

## 4. Pipeline
**Praproses & rekayasa fitur** (`app/features.py`, **satu kode yang sama** untuk training dan API → tidak ada train/serve skew; terbukti oleh `tests/test_forecaster.py::test_train_serve_parity_tier1`):
1. Grid harian lengkap per menu; target = total penjualan hari **t+1..t+3** (diverifikasi identik dengan `target_next_3d_qty` DS).
2. Fitur dihitung pada akhir hari *t* (hari *t* ikut dipakai): lag 0/1/2/3/6/13, rata-rata 3/7 hari, simpangan baku 7/14 hari, proporsi hari nol, kalender hari prediksi.
3. **Fitur sadar-toko:** tren total toko/kategori dan **pangsa menu** terhadap toko/kategori. Total toko jauh lebih sedikit noise-nya daripada satu menu sehingga memperbaiki estimasi level menu.
4. **Target relatif:** model memprediksi *rasio* terhadap level 14 hari. Alasan: data simulasi punya **drift kuat** (rata-rata penjualan per menu-hari naik ±2,1× dari Jan ke Jun; test = 1,59× train) sehingga model pohon dengan target absolut tidak dapat mengekstrapolasi (terlihat di tabel: bias −5,3).
5. Anti-kebocoran: split kronologis DS; baris train dibatasi s.d. 2023-05-21 (jendela target tidak menyentuh test); pemilihan model & hiperparameter hanya dengan rolling-origin CV di dalam train (3 lipatan × 14 hari); **test dievaluasi sekali**; `tests/test_advisor_and_features.py::test_features_are_causal` membuktikan fitur hari *t* tidak berubah bila data masa depan diubah.

## 5. Hasil evaluasi (test kronologis, n = 1.020 baris menu-hari, unit per menu per 3 hari)
| Model / konfigurasi | CV MAE | Test MAE | Test RMSE |
|:--|--:|--:|--:|
| Baseline DS: 3 × rolling-7 | 9,60 | 10,91 | 14,25 |
| Baseline: 3 × rata-rata 14 hari | 9,11 | 9,95 | 13,17 |
| Ridge DS dry-run (replikasi persis: fitur DS + one-hot menu)¹ | 8,96 | 9,53 | 12,45 |
| Ridge DS tanpa one-hot menu (ablation) | – | 10,61 | 13,61 |
| LightGBM, target absolut, fitur menu | – | 10,24 | 13,68 |
| Ridge, target relatif, fitur menu | 9,12 | 9,67 | 12,88 |
| LightGBM, target relatif, fitur menu | 9,26 | 9,75 | 12,85 |
| Ridge, target relatif, fitur menu+toko | 8,86 | 9,84 | 12,71 |
| **LightGBM, target relatif, fitur menu+toko (dipilih)** | **7,83** | **9,13** | **11,70** |

Model dipilih **berdasarkan CV, bukan test**. Dibanding baseline DS: MAE −16,3%, RMSE −17,8%; dibanding Ridge DS: MAE −4,2%, RMSE −6,0%; dibanding baseline naif terbaik (rata-rata 14 hari): MAE −8,3%. Laporan lengkap (WAPE, bias, interval): [`docs/model_report.md`](docs/model_report.md), `models/metrics.json`.

¹ Angka Ridge DS dry-run (MAE 9,53 / RMSE 12,45; notebook DS v7 sub-bab 4.7) **berhasil kami reproduksi persis** dari `data/simulasi_agregasi_harian_ae_warkop_segoro401.csv`. Ridge itu memakai 11 fitur kalender/lag/rolling (`shift(1)`) **ditambah one-hot `menu_id`**; tanpa one-hot hasilnya 10,61 / 13,61. Catatan: README DS hanya menyebut "fitur kalender + lag/rolling", dan salinan CSV di `notebooks/` (DS) berbeda isi dari `data/` (baseline di salinan itu 10,97 / 14,27, tidak sama dengan klaim DS); yang dipakai di sini adalah `data/`.

**Tiga tingkat model sesuai kelengkapan input:** (1) riwayat semua menu ≥ 14 hari → LightGBM sadar-toko; (2) satu menu ≥ 14 hari → rata-rata 14 hari × 3 (terbaik menurut CV untuk satu menu; model ML satu-menu tidak mengalahkannya di CV); (3) 7–13 hari → rata-rata sederhana tanpa interval; < 7 hari → **ditolak**, tidak ada prediksi palsu.

**Ketidakpastian:** interval prediksi 80% dari residual out-of-sample (skala √prediksi). Cakupan di test: 75,2% (tier 1) dan 77,0% (tier 2) — sedikit di bawah nominal; ditampilkan sebagai kisaran, bukan jaminan.

## 6. Smart Stock Advisor
`recommended_restock = max(0, ceil(predicted_3d_qty) + safety_stock − current_stock)`; status `KRITIS/WASPADA/AMAN` mengikuti aturan DS (sama dengan mock FS). Stok tidak dikirim → `DATA_TIDAK_LENGKAP` dan restok `null` (tidak ada angka karangan). Diuji terhadap `RST-01..04` dan **seluruh 30 baris mock DS** (identik).

## 7. Generative AI Business Insight
* Prompt terstruktur berbahasa Indonesia (`app/insight/prompt.py`); masukan LLM hanya **FAKTA JSON** hasil hitung (bukan data mentah); kunci API hanya di server dan dikirim via header.
* **LLM tidak menghitung dan tidak menulis angka restok.** Angka restok/estimasi/stok pada teks akhir dibuat oleh template dari data; LLM menulis ringkasan dan alasan.
* **Validator angka** (`app/insight/validator.py`): setiap angka pada tulisan LLM harus ada di fakta (pembulatan diizinkan); angka baru/menyimpang → tulisan LLM dibuang → fallback. Nama menu (input luar) tidak dapat "menyelundupkan" angka.
* **Fallback deterministik** bila: tidak dikonfigurasi, timeout, kuota habis (429), kunci/model ditolak, JSON rusak, atau angka menyimpang. Ditambah *circuit breaker* (kegagalan beruntun / kuota → LLM dilewati sementara) dan cache hasil (TTL 10 menit). Endpoint tetap HTTP 200.
* **Keterbatasan validator:** memeriksa angka, bukan makna kalimat; arah perubahan ("naik"/"turun") tidak diverifikasi.

## 8. Menjalankan
Prasyarat: Python 3.12.
```bash
python -m venv .venv && .venv\Scripts\activate          # Windows
pip install -r requirements-dev.txt
python -m training.train                                 # latih ulang (±2 menit, deterministik) → models/ + docs/model_report.md
pytest                                                   # seluruh uji
copy .env.example .env                                   # isi SERVICE_API_KEY / GEMINI_API_KEY bila perlu
uvicorn app.main:app --port 8000                         # Swagger: http://127.0.0.1:8000/docs
python scripts/demo_client.py --url http://127.0.0.1:8000   # alur recommend → insight dengan data DS
```
Docker: `docker build -t warkop-ai . && docker run -p 7860:7860 -e SERVICE_API_KEY=... -e GEMINI_API_KEY=... warkop-ai`. Deploy: [`docs/DEPLOY.md`](docs/DEPLOY.md).

Dependensi (dipin di `requirements.txt`): fastapi 0.116.1, uvicorn 0.35.0, pydantic 2.11.7, httpx 0.28.1, numpy 2.1.3, pandas 2.3.1, scikit-learn 1.5.2, lightgbm 4.6.0, joblib 1.5.1. Artefak model dilatih dengan versi ini; layanan mencatat peringatan bila versi saat inferensi berbeda.

## 9. Pengujian
Matriks lengkap dan hasil: [`docs/laporan_pengujian.md`](docs/laporan_pengujian.md).

## 10. Keterbatasan
* Data simulasi dari kafe New York; pola, jam operasional (06.00–20.59), dan harga tidak mewakili Warkop Segoro 401. Belum ada HPP/laba, cuaca, atau acara lokal.
* `safety_stock` dari DS dihitung dari partisi train (rata-rata 22 unit) sedangkan kebutuhan 3 hari periode test rata-rata 51 unit akibat drift; pada data simulasi ini stok aman cenderung rendah terhadap kebutuhan terkini.
* Noise per menu-hari tinggi (simpangan baku kebutuhan 3 hari ≈ 36% dari rata-ratanya); WAPE model terbaik 17,8%.
* Model penuh mensyaratkan riwayat seluruh 30 menu; menu baru/katalog berbeda perlu pelatihan ulang.
* Layanan hosting gratis dapat *cold start*; panggilan generatif bergantung pada kuota provider.
