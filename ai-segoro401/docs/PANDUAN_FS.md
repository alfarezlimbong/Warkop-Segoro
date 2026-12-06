# Panduan untuk Tim Full-Stack: Deploy & Integrasi Layanan AI

Dokumen ini khusus untuk **Kiel & Dhamar**. Detail model/training ada di `README.md` dan tidak perlu dibaca untuk deploy.
Pertanyaan: Adyatma (AE).

> **Data simulasi.** Semua angka dari layanan ini berasal dari data simulasi; tampilkan `disclaimer` dari respons di UI.

## 1. Apa ini?
Satu layanan web (FastAPI, dibungkus Docker) dengan 3 fungsi: prediksi permintaan 3 hari per menu, usulan restok (Smart Stock Advisor), dan penjelasan AI berbahasa Indonesia. **Backend kalian yang memanggilnya** (bukan browser). Layanan tidak punya database; semua data dikirim lewat request.

## 2. Deploy (± 15 menit)
Syarat: platform yang bisa menjalankan **Docker**. Repo ini **publik** (https://github.com/Fikri1902/warkop-segoro401-ai), jadi bisa langsung dihubungkan atau di-clone tanpa undangan.

1. Hubungkan repo ke platform pilihan. `Dockerfile` ada di akar repo, membaca variabel `PORT`, dan tidak butuh perintah build/start tambahan.
   * **Render:** *New → Blueprint* → pilih repo (`render.yaml` sudah ada) atau *New → Web Service → Docker*. Instance gratis tersedia, tetapi Render meminta verifikasi kartu dan instance **tidur setelah ±15 menit idle** (bangun ±1 menit).
   * **Railway / Koyeb / Google Cloud Run / VPS:** build dari `Dockerfile`; cek syarat kartu & kuota gratis masing-masing.
2. Set **environment variables**:

   | Variabel | Isi |
   |---|---|
   | `SERVICE_API_KEY` | **Buat sendiri**, string acak panjang, mis. `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Backend kalian mengirimnya di header `X-API-Key`. |
   | `GEMINI_API_KEY` | *Opsional.* Dari https://aistudio.google.com/apikey. Tanpa ini, penjelasan AI otomatis memakai narasi cadangan (aplikasi tetap jalan). |
   | `LLM_PROVIDER` | `gemini` |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |

   Rahasia hanya di environment platform, **jangan di kode/repo/frontend**.
3. Health check path: `/health`. Port: dari `PORT` (otomatis).
4. Tunggu build selesai (menit pertama ±3–6 menit).

### Cek berhasil (Definition of Done)
```bash
curl https://<URL-KALIAN>/health                    # {"status":"ok","model_loaded":true,...}
# buka https://<URL-KALIAN>/docs                    # Swagger UI muncul
pip install httpx pandas
python scripts/demo_client.py --url https://<URL-KALIAN> --api-key <SERVICE_API_KEY>
# harus mencetak: recommend -> 200, summary 30 menu, insight -> 200 (mode genai ATAU deterministic_fallback)
```
Lalu kirim **URL** ke Adyatma (kunci jangan lewat grup umum).

## 3. Memanggil dari backend
Ada dua panggilan, berurutan.

### 3.1 Rekomendasi restok: `POST /api/v1/recommend`
Kirim **riwayat penjualan harian 14 hari terakhir (atau lebih) untuk semua 30 menu** + stok saat ini.
Berurutan dari terlama → terbaru; elemen terakhir = penjualan pada `as_of_date`; **hari tanpa penjualan harus diisi `0`**.

Sumber data dari skema DS (`transactions`, `master_menu`):
```sql
-- penjualan harian per menu (isi hari kosong dengan 0 di kode)
SELECT menu_id, order_date, SUM(quantity) AS qty
FROM transactions
WHERE order_date BETWEEN :start AND :as_of_date      -- as_of_date - 13 hari s.d. as_of_date
GROUP BY menu_id, order_date;
-- stok saat ini
SELECT menu_id, current_stock FROM master_menu;
```
```js
// Node 18+ (sesuaikan bahasa/stack kalian)
const items = menus.map(m => ({
  menu_id: m.menu_id,
  recent_daily_qty: last14Days.map(d => qtyByMenuDate[m.menu_id]?.[d] ?? 0),   // 14 angka, tanpa celah
  current_stock: m.current_stock,
}));
const res = await fetch(`${process.env.AE_URL}/api/v1/recommend`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.AE_API_KEY },
  body: JSON.stringify({ as_of_date: "2023-06-30", items }),    // tanggal hari terakhir yang lengkap
  signal: AbortSignal.timeout(60_000),                            // 60 dtk: instance gratis bisa baru bangun
});
const rec = await res.json();                                     // simpan/forward ke frontend
```
Respons: lihat `rec.recommendations[]` → `menu_name`, `predicted_3d_qty`, `recommended_restock`, `risk_status`, `calculation_basis`, `prediction_interval`. Bentuknya **superset** dari `contracts/mock_ae_response.json` DS, jadi UI yang dirakit dari mock tetap berfungsi.

Aturan tampilan:
* `risk_status`: `KRITIS` / `WASPADA` / `AMAN` / `DATA_TIDAK_LENGKAP`. Bila `recommended_restock` bernilai `null` (stok belum diisi) tampilkan **"Isi stok dulu"**, bukan 0.
* Tampilkan `calculation_basis` (rumus + angka) sebagai penjelasan "dari mana angka ini", dan `prediction_interval` sebagai **kisaran** (80%).
* Tampilkan `disclaimer` dan `data_label` (data simulasi).
* Menu yang riwayatnya < 7 hari **tidak diprediksi** dan muncul di `skipped_items`; `warnings` berisi catatan untuk ditampilkan.
* Jangan kirim hanya sebagian menu: model terbaik hanya aktif bila **semua 30 menu** dikirim (kalau tidak, layanan tetap menjawab dengan model sederhana + `warnings`).

### 3.2 Penjelasan AI: `POST /api/v1/insight`
Body: `{"recommendation": <respons 3.1 apa adanya>, "kpi_summary": <opsional, ringkasan omzet dari dasbor>}`.
Selalu HTTP 200 bila input valid, walau layanan generatif gagal. Tampilkan `insight_text`; `mode` = `genai` atau `deterministic_fallback` (boleh dibuat badge "Ringkasan AI" / "Ringkasan otomatis"). Timeout sisi kalian ≥ 15 detik.

## 4. Error & penanganan
Semua error berbentuk `{"status":"error","error":{"code","message","details":[{"field","message"}]}}`.

| HTTP | `code` | Artinya / tindakan |
|---|---|---|
| 401 | `unauthorized` | `X-API-Key` salah/hilang → cek environment |
| 422 | `validation_error` | Input salah (tanggal harus `YYYY-MM-DD`, kuantitas ≥ 0, stok bilangan bulat ≥ 0, array tidak kosong); lihat `details[].field` |
| 422 | `unknown_menu_id` | `menu_id` tidak ada di master menu |
| 422 | `insufficient_history` | Semua menu berriwayat < 7 hari |
| 422 | `invalid_insight_input` | `recommendation` yang dikirim ke `/insight` diubah/tidak lengkap |

**Jangan sampai kasir/laporan ikut gagal** bila layanan AI mati atau lambat: tangkap error/timeout, tampilkan pesan "Layanan AI sedang tidak tersedia" atau data rekomendasi terakhir yang valid beserta waktunya (kebutuhan di PDF: ada pesan error/fallback).

## 5. Masalah umum
| Gejala | Penyebab & solusi |
|---|---|
| Panggilan pertama lama/timeout | Instance gratis baru bangun (±1 menit). Panggil `/health` saat startup; pakai timeout ≥ 60 dtk |
| `401` | `X-API-Key` tidak sama dengan `SERVICE_API_KEY` di server |
| `422` pada `/recommend` | Baca `details`; paling sering: kuantitas negatif, tanggal salah format, `current_stock` pecahan |
| `/insight` selalu `deterministic_fallback` | `fallback_reason` menjelaskan: `llm_not_configured` (kunci kosong), `auth` (kunci/izin/model salah), `quota` (kuota habis, otomatis jeda 5 menit), `timeout`, dll. Aplikasi tetap berfungsi |
| Build gagal | Kirim log build ke Adyatma |
