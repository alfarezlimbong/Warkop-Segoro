# Kasir Pintar — Warung Kopi Segoro 401

**Capstone Project Asah 2026 · Tim A26-CS253**

Aplikasi kasir (*Point of Sale*), manajemen stok, laporan omzet, dan rekomendasi restok berbasis AI (**Smart Stock Advisor** & **Business Insight**) untuk UMKM **Warung Kopi Segoro 401**.

> ⚠️ **Catatan Data Simulasi:** Data analitik historis, master 30 menu, dan evaluasi model berasal dari data simulasi tim Data Science (*Coffee Shop Sales*, `store_id = 5`), bukan transaksi riil toko.

---

## 1. Latar Belakang

Sebelumnya, pencatatan pesanan di **Warung Kopi Segoro 401** masih manual di kertas sehingga rawan keliru saat ramai, omzet tidak terekam otomatis, dan pengecekan stok belum memakai acuan laju konsumsi maupun stok aman (*safety stock*).

Aplikasi ini menyederhanakan operasional menjadi satu alur terpadu:
- **Kasir:** mencatat transaksi tunai atau **QRIS Dinamis** dengan struk otomatis dan pemotongan stok *real-time*.
- **Pemilik:** memantau stok, riwayat orderan, grafik omzet, serta melihat prediksi kebutuhan 3 hari dan saran restok dari **Smart Stock Advisor**.

---

## 2. Arsitektur Singkat

```text
Frontend React + Vite (src/) ──► Backend Express (backend-segoro401/) ──► MySQL (segoro401_db)
                                           │
                                           ▼
                                 Layanan AI FastAPI (ai-segoro401/)
```

| Komponen | Lokasi | Teknologi | Port Lokal |
|---|---|---|---|
| Frontend | [`src/`](src/) | React 19, Vite 8, React Router, Recharts | `5173` |
| Backend | [`backend-segoro401/`](backend-segoro401/) | Express 5, `mysql2`, JWT, `bcryptjs` | `3000` |
| Layanan AI | [`ai-segoro401/`](ai-segoro401/) | FastAPI, LightGBM, Gemini API | `8000` |
| Database | [`backend-segoro401/database/`](backend-segoro401/database/) | MySQL | `3306` |

---

## 3. Panduan Penggunaan

1. **Login ([`src/pages/Login.jsx`](src/pages/Login.jsx)):**
   - **Pemilik (PIN 6 digit):** akses semua halaman (`Kasir`, `Menu`, `Orderan`, `Ringkasan`, `Omzet`, `Advisor`).
   - **Kasir (username & password):** akses halaman **Kasir (`/pos`)**.
2. **Kasir (`/pos` — [`src/pages/POS.jsx`](src/pages/POS.jsx)):** pilih menu, atur keranjang, lalu bayar **Tunai** atau **QRIS Dinamis** ([`src/components/QrisDinamisModal.jsx`](src/components/QrisDinamisModal.jsx)) dan cetak struk ([`src/components/StrukModal.jsx`](src/components/StrukModal.jsx)).
3. **Menu & Stok (`/stok` — [`src/pages/Stok.jsx`](src/pages/Stok.jsx)):** tambah stok masuk (`POST /api/stok/masuk`) atau tambah menu baru (`POST /api/produk`).
4. **Orderan (`/riwayat` — [`src/pages/Riwayat.jsx`](src/pages/Riwayat.jsx)):** lihat detail transaksi dan hapus/reset transaksi dengan konfirmasi PIN pemilik.
5. **Ringkasan & Omzet (`/dashboard`, `/omzet`):** pantau KPI, stok menipis, grafik omzet, serta jam sibuk simulasi DS.
6. **Smart Stock Advisor (`/stock-advisor` — [`src/pages/StockAdvisor.jsx`](src/pages/StockAdvisor.jsx)):** lihat estimasi permintaan 3 hari, saran restok (`max(0, ceil(estimasi 3 hari) + stok aman - stok)`), status (`KRITIS` / `WASPADA` / `AMAN`), dan ringkasan insight bisnis.

---

## 4. Menjalankan Secara Lokal

### Persiapan Database & Env
1. Jalankan MySQL (`3306`) lalu impor [`backend-segoro401/database/schema.sql`](backend-segoro401/database/schema.sql). *(Opsional: isi histori demo dengan `node backend-segoro401/database/seed_demo_history.js`.)*
2. Salin templat env (jangan unggah `.env` asli ke GitHub):
   - [`backend-segoro401/.env.example`](backend-segoro401/.env.example) → `backend-segoro401/.env` (isi kredensial MySQL, `JWT_SECRET`, `OWNER_PIN`, `AI_URL`, `AI_API_KEY`).
   - [`ai-segoro401/.env.example`](ai-segoro401/.env.example) → `ai-segoro401/.env` (samakan `SERVICE_API_KEY` dengan `AI_API_KEY`; `GEMINI_API_KEY` opsional).

### Menjalankan Layanan
- **Cepat (Windows + PM2):** jalankan [`nyalakan-layanan.bat`](nyalakan-layanan.bat) untuk MySQL, AI, & Backend, lalu jalankan frontend:
  ```bash
  npm install && npm run dev
  ```
- **Manual per terminal:**
  - AI: `cd ai-segoro401 && .venv\Scripts\activate && uvicorn app.main:app --host 127.0.0.1 --port 8000`
  - Backend: `cd backend-segoro401 && npm install && npm run dev`
  - Frontend: `npm install && npm run dev`

URL API produksi saat ini diarahkan ke `https://warkop-segoro-backend.vercel.app/api` pada [`.env.production`](.env.production) dan [`src/config.js`](src/config.js).

---

## 5. Lokasi Bukti per Learning Path (LP)

- **Front-End & Back-End / Full-Stack:**
  - Frontend: [`src/App.jsx`](src/App.jsx), [`src/routes/ProtectedRoute.jsx`](src/routes/ProtectedRoute.jsx), [`src/config.js`](src/config.js), [`src/pages/`](src/pages/), [`src/components/`](src/components/), [`src/services/`](src/services/), [`src/utils/qrisDinamis.js`](src/utils/qrisDinamis.js)
  - Backend: [`backend-segoro401/src/server.js`](backend-segoro401/src/server.js), [`backend-segoro401/src/config/db.js`](backend-segoro401/src/config/db.js), [`backend-segoro401/src/middleware/authMiddleware.js`](backend-segoro401/src/middleware/authMiddleware.js), [`backend-segoro401/src/routes/`](backend-segoro401/src/routes/), [`backend-segoro401/src/controllers/`](backend-segoro401/src/controllers/), [`backend-segoro401/database/`](backend-segoro401/database/), [`backend-segoro401/vercel.json`](backend-segoro401/vercel.json)
- **AI Engineer (AE):**
  - [`ai-segoro401/README.md`](ai-segoro401/README.md), [`ai-segoro401/app/main.py`](ai-segoro401/app/main.py), [`ai-segoro401/app/features.py`](ai-segoro401/app/features.py), [`ai-segoro401/app/forecaster.py`](ai-segoro401/app/forecaster.py), [`ai-segoro401/app/advisor.py`](ai-segoro401/app/advisor.py), [`ai-segoro401/app/insight/`](ai-segoro401/app/insight/), [`ai-segoro401/training/train.py`](ai-segoro401/training/train.py), [`ai-segoro401/models/metrics.json`](ai-segoro401/models/metrics.json), [`ai-segoro401/docs/`](ai-segoro401/docs/), [`ai-segoro401/tests/`](ai-segoro401/tests/)
- **Data Science (DS) — artefak referensi di repo ini:**
  - [`src/data/dsInsight.js`](src/data/dsInsight.js), [`backend-segoro401/data/`](backend-segoro401/data/), [`ai-segoro401/data/`](ai-segoro401/data/), [`ai-segoro401/reference_ds/`](ai-segoro401/reference_ds/) (repo DS: `https://github.com/Luth06/segoro401-data-science`)
