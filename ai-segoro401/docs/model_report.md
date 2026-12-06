# Laporan Evaluasi Model (dibuat otomatis oleh `training/train.py`)

> **DATA SIMULASI.** Semua angka berasal dari data simulasi DS (bukan transaksi riil Warkop Segoro 401).

**Protokol.** Split kronologis DS: train s.d. 2023-05-24, test 2023-05-25 s.d. 2023-06-30
(n uji = 1020 baris menu-hari; rata-rata kebutuhan 3 hari = 51.18, simpangan baku = 18.32).
Baris train dibatasi s.d. 2023-05-21 agar jendela target tidak menyentuh test. Pemilihan model dan hiperparameter
hanya memakai rolling-origin CV di dalam train (3 lipatan x 14 hari). Test dievaluasi sekali.

| Model / konfigurasi | CV MAE | Test MAE | Test RMSE | WAPE | Bias |
| :-- | --: | --: | --: | --: | --: |
| Baseline DS: 3 x rolling-7 (shift(1)) | 9.60 | 10.91 | 14.25 | 21.3% | -0.36 |
| Baseline: 3 x rata-rata 7 hari (hari t ikut) | 9.56 | 10.89 | 14.02 | 21.3% | -0.09 |
| Baseline: 3 x rata-rata 14 hari | 9.11 | 9.95 | 13.17 | 19.4% | -0.86 |
| Ridge DS dry-run (replikasi persis: fitur DS + one-hot menu) | 8.96 | 9.53 | 12.45 | 18.6% | -1.03 |
| Ridge DS tanpa one-hot menu (ablation) | - | 10.61 | 13.61 | 20.7% | +1.42 |
| LightGBM, target ABSOLUT, fitur menu | - | 10.24 | 13.68 | 20.0% | -5.33 |
| Ridge, target relatif, fitur menu | 9.12 | 9.67 | 12.88 | 18.9% | -1.61 |
| LightGBM, target relatif, fitur menu | 9.26 | 9.75 | 12.85 | 19.1% | -1.25 |
| Ridge, target relatif, fitur menu+toko | 8.86 | 9.84 | 12.71 | 19.2% | +1.97 |
| LightGBM, target relatif, fitur menu+toko | 7.83 | 9.13 | 11.70 | 17.8% | +1.99 |

**Model terpilih (berdasarkan CV, bukan test)**
- Semua menu sekaligus (`/recommend`): `lgbm_store`
- Satu menu (`/predict`): `baseline_mean14` (skor CV MAE: ridge_menu = 9.12, lgbm_menu = 9.26, baseline_mean14 = 9.11)

**Perbaikan model terpilih (semua menu) di test:** MAE 16.3% dan RMSE 17.83% lebih rendah
dari baseline DS; MAE 8.27% dibanding baseline naif terbaik (rata-rata 14 hari);
MAE 4.21% dibanding Ridge DS hasil replikasi.

**Interval prediksi 80%** (kuantil residual out-of-sample, skala sqrt(prediksi)):
cakupan test tier-1 = 75.2%, tier-2 = 77.0% (nominal 80%).
Cakupan sedikit di bawah nominal; dugaan penyebab (belum diuji): drift naik antara periode CV dan test membuat residual test lebih besar.

**Catatan jujur**
- Noise per menu-hari tinggi (simpangan baku kebutuhan 3 hari sekitar 36% dari rata-ratanya); dugaan kami sebagian besar error berasal dari fluktuasi acak data simulasi, bukan dari kelemahan model (belum dibuktikan).
- Ridge DS dry-run (MAE 9,53 / RMSE 12,45) **berhasil direproduksi persis**. Ia memakai 11 fitur kalender/lag/rolling (`shift(1)`)
  ditambah one-hot `menu_id`; tanpa one-hot hasilnya 10,61 / 13,61 (identitas menu menyumbang ±1 unit MAE). Skor CV-nya (8,96) sedikit
  lebih baik daripada baseline 14 hari (9,11) tetapi selisihnya kecil dibanding variasi antar-lipatan, dan model ini bergantung pada
  fitur DS dan identitas menu, sehingga tidak dipakai untuk layanan satu-menu.
- Model dilatih ulang pada seluruh data berlabel untuk artefak produksi; metrik di atas berasal dari model yang dilatih pada train saja.
