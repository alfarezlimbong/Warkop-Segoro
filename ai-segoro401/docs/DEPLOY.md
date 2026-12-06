# Panduan Deploy Layanan AI

Target: layanan dapat diakses online oleh backend FS, terdokumentasi di Swagger, kunci tidak terekspos, **tanpa biaya**.

> **Hugging Face Spaces tidak dipakai.** Per Des 2026 Space Docker/Gradio di CPU gratis mensyaratkan langganan PRO (API membalas `402 Payment Required`: *"hosting Gradio and Docker Spaces on free cpu-basic requires a PRO subscription"*). Hanya Space statis yang gratis, dan itu tidak dapat menjalankan FastAPI.
>
> Langkah di bawah memerlukan akun milik tim dan belum pernah dijalankan dari repo ini. `docker build` belum diuji di mesin pengembang (Docker tidak terpasang); build pertama terjadi di Render.

## 1. Render (instance gratis, Docker)
Batas instance gratis menurut dokumentasi Render: tidur setelah 15 menit tanpa trafik (bangun ±1 menit saat ada request), 750 jam instance per bulan, satu instance, dapat di-restart kapan saja. Layanan ini memakai ±160 MB RAM saat diberi beban (diukur lokal).

1. Repo GitHub: https://github.com/Fikri1902/warkop-segoro401-ai (publik; isi folder `ae-service/`, tanpa `.env` yang di-gitignore). Pastikan **tidak ada rahasia** yang di-commit; kunci hanya di environment platform.
2. Daftar/login di render.com dengan akun GitHub → **New → Blueprint** → pilih repo → Render membaca `render.yaml`.
3. Saat diminta, isi dua rahasia: `SERVICE_API_KEY` (string acak ≥ 32 karakter; dipakai backend FS di header `X-API-Key`) dan `GEMINI_API_KEY`.
4. Tunggu build selesai (menit pertama paling lama) → buka `https://<nama-service>.onrender.com/health` → harus `status: ok`; `/docs` menampilkan Swagger.
5. Uji dari mesin lain: `python scripts/demo_client.py --url https://<nama-service>.onrender.com --api-key <SERVICE_API_KEY>` → `/recommend` 200 dan `/insight` `mode: genai`.
6. Opsional: di dashboard pilih region **Singapore** agar lebih dekat ke pengguna di Indonesia.

Alternatif dengan `Dockerfile` yang sama (variabel `PORT`): Railway, Google Cloud Run, Koyeb; periksa syarat kartu dan kuota gratis masing-masing sebelum memilih.

## 2. Demo sementara dari laptop (cadangan)
```bash
uvicorn app.main:app --port 8000
cloudflared tunnel --url http://localhost:8000     # URL publik sementara; mati bila laptop/proses berhenti
```
Cocok untuk demo singkat, bukan untuk integrasi berhari-hari.

## 3. Variabel lingkungan
| Variabel | Wajib | Keterangan |
|---|---|---|
| `SERVICE_API_KEY` | **Ya (produksi)** | Kunci `X-API-Key` untuk backend FS. Kosong = tanpa autentikasi (jangan di server publik); melindungi kuota Gemini dari penyalahgunaan |
| `GEMINI_API_KEY` | Tidak | Kosong → `/insight` selalu fallback deterministik |
| `GEMINI_MODEL` | Tidak | Default `gemini-3.5-flash-lite`. Nama model Google berubah berkala (mis. `gemini-2.5-flash` sudah deprecated); periksa daftar model terbaru bila `fallback_reason` = `auth` |
| `LLM_PROVIDER` | Tidak | `gemini` (default) atau `none` |
| `LLM_TIMEOUT_SECONDS` | Tidak | Default 12 |
| `LLM_CACHE_TTL_SECONDS` / `LLM_FAILURE_THRESHOLD` / `LLM_COOLDOWN_SECONDS` / `LLM_QUOTA_COOLDOWN_SECONDS` | Tidak | Cache 600 s; sirkuit terbuka setelah 3 kegagalan transport selama 60 s; kuota/auth 300 s |
| `CORS_ORIGINS` | Tidak | Default `*`. Backend-ke-backend tidak butuh CORS |

## 4. Catatan operasional
* **Cold start:** instance gratis tidur saat idle. FS sebaiknya memanggil `/health` saat startup dan memakai timeout longgar (≥ 60 detik untuk panggilan pertama); bila AE tidak tersedia, FS menampilkan data terakhir yang valid atau pesan jelas.
* **Satu instance:** cache dan circuit breaker berada di memori proses dan hilang saat instance tidur; cukup untuk MVP.
* **Log:** tidak mencatat kunci API; kunci Gemini dikirim lewat header, bukan URL.
* **Memperbarui model:** `python -m training.train` → commit `models/demand_model.joblib` dan `models/metrics.json` → push (Render redeploy otomatis).
