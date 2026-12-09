import fs from 'fs';
import path from 'path';

const ROOT = 'c:/frontend-segoro3/frontend-segoro';
const UA_DIR = path.join(ROOT, '.ua');
const INPUT_PATH = path.join(UA_DIR, 'tmp', 'ua-file-analyzer-input-2.json');
const EXTRACT_PATH = path.join(UA_DIR, 'tmp', 'ua-file-extract-results-2.json');
const INTERMEDIATE_DIR = path.join(UA_DIR, 'intermediate');

const input = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
const extract = JSON.parse(fs.readFileSync(EXTRACT_PATH, 'utf8'));

const fileMeta = {
  'ai-segoro401/app/__init__.py': {
    summary: 'Penanda paket Python untuk modul utama aplikasi AI Segoro 401.',
    tags: ['entry-point', 'package-init', 'python'],
  },
  'ai-segoro401/app/advisor.py': {
    summary: 'Modul Smart Stock Advisor deterministik yang menghitung jumlah restok dan mengklasifikasikan status risiko stok (KRITIS, WASPADA, AMAN).',
    tags: ['business-logic', 'inventory', 'restock', 'deterministic'],
    languageNotes: 'Menggunakan pembulatan math.ceil pada nilai prediksi 1 desimal agar perhitungan basis restok konsisten dan dapat ditelusuri.'
  },
  'ai-segoro401/app/catalog.py': {
    summary: 'Pengelola katalog master menu yang memuat data item menu, harga satuan, dan safety stock dari berkas CSV.',
    tags: ['data-model', 'catalog', 'csv-loader', 'inventory'],
  },
  'ai-segoro401/app/config.py': {
    summary: 'Pemuat konfigurasi layanan berbasis environment variable dan berkas .env untuk path model, API key, CORS, serta parameter LLM Gemini.',
    tags: ['configuration', 'environment', 'settings'],
  },
  'ai-segoro401/app/errors.py': {
    summary: 'Definisi kelas ApiError dan handler pengecualian FastAPI untuk menghasilkan amplop respons error berbahasa Indonesia yang seragam.',
    tags: ['error-handling', 'middleware', 'fastapi', 'api'],
  },
  'ai-segoro401/app/features.py': {
    summary: 'Pipeline feature engineering bersama untuk training dan inferensi guna mencegah train/serve skew pada prediksi permintaan 3 hari.',
    tags: ['feature-engineering', 'ml-pipeline', 'time-series', 'shared-module'],
    languageNotes: 'Menghitung fitur rolling kausal dan rasio target relatif terhadap level 14 hari terakhir untuk menangani drift data.'
  },
  'ai-segoro401/app/forecaster.py': {
    summary: 'Mesin inferensi prediksi permintaan 3 hari yang memilih tier model (LightGBM sadar-toko, model tunggal, atau moving average) sesuai kelengkapan riwayat.',
    tags: ['ml-inference', 'forecasting', 'lightgbm', 'service'],
    languageNotes: 'Menerapkan strategi multi-tier fallback (Tier 1-3) dan menolak riwayat kurang dari 7 hari via InsufficientHistory.'
  },
  'ai-segoro401/app/insight/facts.py': {
    summary: 'Pembangun objek FAKTA terverifikasi dari hasil rekomendasi dan ringkasan KPI sebagai sumber kebenaran tunggal bagi narasi AI.',
    tags: ['insight', 'data-preparation', 'validation', 'fact-extraction'],
  },
  'ai-segoro401/app/insight/fallback.py': {
    summary: 'Generator narasi bisnis deterministik tanpa LLM sebagai cadangan saat layanan AI tidak tersedia, timeout, atau gagal validasi.',
    tags: ['insight', 'fallback', 'deterministic', 'narration'],
  },
  'ai-segoro401/app/insight/llm.py': {
    summary: 'Klien REST asinkron untuk Gemini API dengan pengelolaan header otentikasi aman dan klasifikasi error untuk mekanisme circuit breaker.',
    tags: ['llm-client', 'gemini', 'http-client', 'integration'],
  },
  'ai-segoro401/app/insight/prompt.py': {
    summary: 'Definisi system prompt dan pembangun user prompt terstruktur berbahasa Indonesia dengan aturan ketat anti-halusinasi angka.',
    tags: ['prompt-engineering', 'insight', 'llm'],
  },
  'ai-segoro401/app/insight/render.py': {
    summary: 'Perender teks akhir insight bisnis yang menggabungkan narasi dengan angka restok dan estimasi terverifikasi dari template FAKTA.',
    tags: ['rendering', 'insight', 'template'],
  },
  'ai-segoro401/app/insight/service.py': {
    summary: 'Orkestrator layanan Generative AI Business Insight yang mengelola caching, timeout LLM, validasi angka, fallback otomatis, dan circuit breaker.',
    tags: ['service', 'orchestration', 'circuit-breaker', 'cache', 'insight'],
  },
  'ai-segoro401/app/insight/validator.py': {
    summary: 'Validator konsistensi angka yang mengekstrak token numerik format Indonesia dari keluaran LLM dan memastikannya cocok dengan FAKTA.',
    tags: ['validation', 'guardrail', 'insight', 'regex'],
    languageNotes: 'Mendukung format angka Indonesia (titik ribuan, koma desimal) serta masking nama menu dan tanggal agar tidak memicu false positive.'
  },
  'ai-segoro401/app/main.py': {
    summary: 'Titik masuk utama aplikasi FastAPI yang menginisialisasi dependensi, middleware CORS, autentikasi API key, dan endpoint prediksi, rekomendasi, serta insight.',
    tags: ['entry-point', 'fastapi', 'api-handler', 'router'],
  },
  'ai-segoro401/app/schemas.py': {
    summary: 'Definisi skema Pydantic ketat untuk request dan response endpoint /predict, /recommend, dan /insight beserta validator tanggal dan riwayat.',
    tags: ['schema', 'pydantic', 'validation', 'api-contract'],
  },
  'ai-segoro401/app/security.py': {
    summary: 'Dependensi keamanan FastAPI untuk memverifikasi header X-API-Key menggunakan perbandingan constant-time.',
    tags: ['security', 'authentication', 'middleware', 'api-key'],
  },
  'ai-segoro401/app/text.py': {
    summary: 'Utilitas pemformatan angka, mata uang Rupiah, dan teks disclaimer untuk data simulasi maupun data riil.',
    tags: ['utility', 'formatting', 'localization'],
  },
  'ai-segoro401/tests/conftest.py': {
    summary: 'Konfigurasi fixture Pytest bersama untuk memuat dataset simulasi harian, katalog menu, forecaster, dan data kontrak mock.',
    tags: ['test', 'fixture', 'pytest'],
  },
  'ai-segoro401/tests/test_advisor_and_features.py': {
    summary: 'Suite pengujian unit untuk memverifikasi logika restok Smart Stock Advisor dan sifat kausal fitur agar bebas kebocoran data.',
    tags: ['test', 'unit-test', 'advisor', 'features'],
  },
  'ai-segoro401/tests/test_api.py': {
    summary: 'Suite pengujian integrasi API FastAPI yang memverifikasi kontrak endpoint, validasi payload, autentikasi API key, dan kasus batas stok.',
    tags: ['test', 'integration-test', 'api', 'fastapi'],
  },
  'ai-segoro401/tests/test_forecaster.py': {
    summary: 'Suite pengujian model forecaster untuk memastikan paritas train/serve, pemilihan tier model, dan akurasi terhadap baseline naif.',
    tags: ['test', 'ml-test', 'forecaster'],
  },
  'ai-segoro401/tests/test_insight.py': {
    summary: 'Suite pengujian menyeluruh untuk modul insight: validasi angka, fallback deterministik, circuit breaker, dan integrasi klien Gemini.',
    tags: ['test', 'insight', 'llm-test', 'circuit-breaker'],
  },
  'ai-segoro401/training/train.py': {
    summary: 'Pipeline pelatihan dan evaluasi model prediksi permintaan 3 hari menggunakan rolling-origin cross-validation (LightGBM dan Ridge) serta ekspor artefak joblib.',
    tags: ['ml-training', 'pipeline', 'lightgbm', 'evaluation'],
  },
};

const subMeta = {
  // advisor.py
  'ai-segoro401/app/advisor.py:ceil_pred': { summary: 'Membulatkan ke atas nilai prediksi 3 hari yang telah dibulatkan 1 desimal.', tags: ['utility', 'math', 'restock'] },
  'ai-segoro401/app/advisor.py:restock_qty': { summary: 'Menghitung jumlah unit restok yang disarankan berdasarkan prediksi 3 hari, safety stock, dan stok saat ini.', tags: ['business-logic', 'restock', 'calculation'] },
  'ai-segoro401/app/advisor.py:classify_risk': { summary: 'Mengklasifikasikan risiko persediaan menjadi KRITIS, WASPADA, atau AMAN.', tags: ['business-logic', 'risk-classification', 'inventory'] },
  'ai-segoro401/app/advisor.py:calculation_basis': { summary: 'Menyusun teks penjelasan rumus perhitungan restok yang mudah ditelusuri pengguna.', tags: ['formatting', 'restock', 'explanation'] },

  // catalog.py
  'ai-segoro401/app/catalog.py:MenuItem': { summary: 'Dataclass immutable yang merepresentasikan atribut satu item menu dalam katalog.', tags: ['data-model', 'dataclass', 'menu'] },
  'ai-segoro401/app/catalog.py:Catalog': { summary: 'Kelas pengelola kumpulan MenuItem dengan pemuatan dari berkas CSV dan pencarian berdasarkan menu_id.', tags: ['repository', 'catalog', 'csv'] },

  // config.py
  'ai-segoro401/app/config.py:_load_dotenv': { summary: 'Membaca berkas .env secara lokal dan mengisi environment variable yang belum diset.', tags: ['utility', 'dotenv', 'configuration'] },
  'ai-segoro401/app/config.py:_float': { summary: 'Mengambil environment variable bertipe float dengan nilai default aman.', tags: ['utility', 'configuration'] },
  'ai-segoro401/app/config.py:_int': { summary: 'Mengambil environment variable bertipe integer dengan nilai default aman.', tags: ['utility', 'configuration'] },
  'ai-segoro401/app/config.py:Settings': { summary: 'Dataclass konfigurasi utama layanan meliputi path artefak, API key, CORS, dan pengaturan LLM.', tags: ['configuration', 'dataclass', 'settings'] },
  'ai-segoro401/app/config.py:load_settings': { summary: 'Memuat berkas .env lalu membangun instance Settings dari environment variable.', tags: ['factory', 'configuration', 'settings'] },

  // errors.py
  'ai-segoro401/app/errors.py:ApiError': { summary: 'Exception khusus API yang membawa status HTTP, kode error, pesan, dan detail validasi.', tags: ['error-handling', 'exception', 'api'] },
  'ai-segoro401/app/errors.py:error_body': { summary: 'Membentuk struktur payload JSON standar untuk respons error API.', tags: ['error-handling', 'formatting', 'api'] },
  'ai-segoro401/app/errors.py:_clean_msg': { summary: 'Membersihkan awalan pesan error bawaan Pydantic agar lebih ringkas.', tags: ['utility', 'error-handling'] },
  'ai-segoro401/app/errors.py:install_error_handlers': { summary: 'Mendaftarkan seluruh handler pengecualian (ApiError, validasi, HTTP, dan tak terduga) pada aplikasi FastAPI.', tags: ['middleware', 'error-handling', 'fastapi'] },

  // features.py
  'ai-segoro401/app/features.py:_add_store_features': { summary: 'Menambahkan fitur agregat tingkat toko (rata-rata penjualan seluruh menu) pada dataframe fitur.', tags: ['feature-engineering', 'aggregation'] },
  'ai-segoro401/app/features.py:_grouped_rolling': { summary: 'Menghitung statistik rolling window terkelompok per menu secara kausal.', tags: ['feature-engineering', 'time-series'] },
  'ai-segoro401/app/features.py:build_features': { summary: 'Membangun matriks fitur lengkap per menu-hari untuk kebutuhan training maupun inferensi.', tags: ['feature-engineering', 'ml-pipeline'] },
  'ai-segoro401/app/features.py:add_targets': { summary: 'Menambahkan kolom target total penjualan 3 hari ke depan (t+1 s.d. t+3) dan rasio relatifnya.', tags: ['feature-engineering', 'training'] },
  'ai-segoro401/app/features.py:history_to_frame': { summary: 'Mengonversi daftar kuantitas riwayat harian menjadi DataFrame terurut yang siap diekstrak fiturnya.', tags: ['data-transformation', 'preprocessing'] },

  // forecaster.py
  'ai-segoro401/app/forecaster.py:InsufficientHistory': { summary: 'Exception yang dilempar saat panjang riwayat penjualan kurang dari batas minimum 7 hari.', tags: ['exception', 'validation', 'forecasting'] },
  'ai-segoro401/app/forecaster.py:Forecast': { summary: 'Dataclass hasil prediksi permintaan 3 hari beserta rincian harian, interval, dan metrik tren.', tags: ['data-model', 'forecasting', 'dataclass'] },
  'ai-segoro401/app/forecaster.py:split_daily': { summary: 'Membagi total prediksi 3 hari menjadi 3 nilai harian secara proporsional.', tags: ['utility', 'forecasting'] },
  'ai-segoro401/app/forecaster.py:Forecaster': { summary: 'Kelas utama inferensi yang memuat artefak model joblib dan menjalankan prediksi Tier 1, Tier 2, atau Tier 3.', tags: ['ml-inference', 'service', 'forecasting'] },

  // insight/facts.py
  'ai-segoro401/app/insight/facts.py:InsightInputError': { summary: 'Exception validasi ketika input rekomendasi dan KPI tidak konsisten atau tidak lengkap.', tags: ['exception', 'validation', 'insight'] },
  'ai-segoro401/app/insight/facts.py:_clean_str': { summary: 'Membersihkan dan membatasi panjang string agar aman dari karakter kontrol atau payload berlebih.', tags: ['sanitization', 'utility'] },
  'ai-segoro401/app/insight/facts.py:_augment_kpi': { summary: 'Menghitung metrik turunan KPI terverifikasi seperti persentase dan rasio jika tersedia.', tags: ['kpi', 'calculation', 'insight'] },
  'ai-segoro401/app/insight/facts.py:build_facts': { summary: 'Menyusun struktur JSON FAKTA terverifikasi berisi ringkasan stok, top prioritas restok, dan KPI.', tags: ['fact-extraction', 'insight', 'validation'] },
  'ai-segoro401/app/insight/facts.py:allowed_numbers': { summary: 'Mengumpulkan himpunan angka yang diizinkan muncul dalam narasi berdasarkan FAKTA.', tags: ['validation', 'guardrail', 'insight'] },
  'ai-segoro401/app/insight/facts.py:mask_terms': { summary: 'Mengumpulkan daftar istilah (seperti nama menu) yang perlu dimasking sebelum pengecekan angka.', tags: ['validation', 'sanitization', 'insight'] },
  'ai-segoro401/app/insight/facts.py:allowed_menu_ids': { summary: 'Mengambil daftar menu_id valid yang boleh dirujuk oleh narasi prioritas restok.', tags: ['validation', 'insight'] },
  'ai-segoro401/app/insight/facts.py:facts_json': { summary: 'Menserialisasi objek FAKTA menjadi string JSON ringkas untuk disisipkan ke prompt.', tags: ['serialization', 'insight'] },
  'ai-segoro401/app/insight/facts.py:as_date_str': { summary: 'Mengonversi objek tanggal atau string menjadi format tanggal ISO YYYY-MM-DD.', tags: ['utility', 'date'] },

  // insight/fallback.py
  'ai-segoro401/app/insight/fallback.py:_kpi_sentence': { summary: 'Menyusun kalimat ringkasan KPI penjualan historis dari data FAKTA.', tags: ['narration', 'kpi', 'fallback'] },
  'ai-segoro401/app/insight/fallback.py:_reason': { summary: 'Menghasilkan kalimat alasan berbasis data untuk satu item prioritas restok.', tags: ['narration', 'restock', 'fallback'] },
  'ai-segoro401/app/insight/fallback.py:generate_fallback': { summary: 'Menghasilkan objek insight terstruktur secara deterministik tanpa memanggil LLM.', tags: ['fallback', 'insight', 'deterministic'] },

  // insight/llm.py
  'ai-segoro401/app/insight/llm.py:LLMError': { summary: 'Exception yang mengklasifikasikan kegagalan pemanggilan LLM (timeout, quota, auth, http, network, blocked, empty).', tags: ['exception', 'llm', 'error-handling'] },
  'ai-segoro401/app/insight/llm.py:LLMClient': { summary: 'Protokol antarmuka abstrak bagi klien LLM yang menyediakan metode asinkron generate_json.', tags: ['interface', 'protocol', 'llm'] },
  'ai-segoro401/app/insight/llm.py:GeminiClient': { summary: 'Implementasi klien REST Gemini menggunakan httpx dengan pengiriman API key lewat header.', tags: ['llm-client', 'gemini', 'async'] },

  // insight/prompt.py
  'ai-segoro401/app/insight/prompt.py:build_user_prompt': { summary: 'Membungkus string JSON FAKTA ke dalam template user prompt untuk dikirim ke LLM.', tags: ['prompt-engineering', 'insight'] },

  // insight/render.py
  'ai-segoro401/app/insight/render.py:render_text': { summary: 'Merender teks insight akhir beserta daftar prioritas restok dan disclaimer sesuai mode genai atau fallback.', tags: ['rendering', 'formatting', 'insight'] },

  // insight/service.py
  'ai-segoro401/app/insight/service.py:InsightService': { summary: 'Layanan orkestrasi insight yang menangani caching TTL, circuit breaker, pemanggilan LLM, validasi, dan fallback.', tags: ['service', 'circuit-breaker', 'cache', 'insight'] },

  // insight/validator.py
  'ai-segoro401/app/insight/validator.py:_parse_token': { summary: 'Mengurai token angka format Indonesia atau internasional menjadi nilai float.', tags: ['parsing', 'localization', 'validation'] },
  'ai-segoro401/app/insight/validator.py:extract_numbers': { summary: 'Mengekstrak seluruh token angka dari teks narasi menggunakan regex.', tags: ['regex', 'extraction', 'validation'] },
  'ai-segoro401/app/insight/validator.py:date_components': { summary: 'Mengekstrak komponen angka tanggal YYYY-MM-DD agar tidak dianggap angka baru.', tags: ['regex', 'date', 'validation'] },
  'ai-segoro401/app/insight/validator.py:collect_allowed': { summary: 'Mengumpulkan seluruh nilai numerik dari struktur objek FAKTA secara rekursif.', tags: ['validation', 'recursion', 'guardrail'] },
  'ai-segoro401/app/insight/validator.py:_expand': { summary: 'Memperluas himpunan angka yang diizinkan dengan variasi pembulatan 1-2 desimal, floor, dan ceil.', tags: ['validation', 'math'] },
  'ai-segoro401/app/insight/validator.py:NumberCheck': { summary: 'Dataclass hasil pemeriksaan konsistensi angka beserta daftar angka yang tidak cocok.', tags: ['data-model', 'validation'] },
  'ai-segoro401/app/insight/validator.py:_mask': { summary: 'Menghapus istilah tertentu (seperti nama menu) dari teks sebelum ekstraksi angka.', tags: ['sanitization', 'validation'] },
  'ai-segoro401/app/insight/validator.py:check_numbers': { summary: 'Memeriksa apakah seluruh angka pada daftar teks berada dalam himpunan angka FAKTA yang diizinkan.', tags: ['validation', 'guardrail'] },
  'ai-segoro401/app/insight/validator.py:InsightValidation': { summary: 'Dataclass hasil validasi struktur dan angka insight beserta daftar masalah yang ditemukan.', tags: ['data-model', 'validation'] },
  'ai-segoro401/app/insight/validator.py:validate_insight': { summary: 'Memvalidasi kelengkapan struktur JSON, keabsahan menu_id, dan konsistensi angka keluaran LLM.', tags: ['validation', 'guardrail', 'insight'] },

  // main.py
  'ai-segoro401/app/main.py:_llm_from_settings': { summary: 'Membuat instance klien LLM (GeminiClient atau None) berdasarkan konfigurasi Settings.', tags: ['factory', 'llm', 'configuration'] },
  'ai-segoro401/app/main.py:create_app': { summary: 'Factory aplikasi FastAPI yang merakit lifespan, CORS, error handler, dan seluruh rute API.', tags: ['factory', 'fastapi', 'entry-point'] },
  'ai-segoro401/app/main.py:_interval': { summary: 'Mengonversi interval prediksi dari objek Forecast menjadi skema PredictionInterval.', tags: ['mapper', 'schema'] },

  // schemas.py
  'ai-segoro401/app/schemas.py:parse_iso_date': { summary: 'Memvalidasi dan mengurai string tanggal format YYYY-MM-DD.', tags: ['validation', 'date'] },
  'ai-segoro401/app/schemas.py:_check_history': { summary: 'Memvalidasi daftar kuantitas riwayat harian agar non-negatif, finite, dan tidak kosong.', tags: ['validation', 'time-series'] },
  'ai-segoro401/app/schemas.py:_StrictModel': { summary: 'Model dasar Pydantic dengan konfigurasi ketat (menolak field ekstra dan NaN/Inf).', tags: ['schema', 'pydantic', 'base-class'] },
  'ai-segoro401/app/schemas.py:PredictRequest': { summary: 'Skema payload permintaan untuk endpoint prediksi satu menu /predict.', tags: ['schema', 'request', 'pydantic'] },
  'ai-segoro401/app/schemas.py:RecommendItem': { summary: 'Skema item menu beserta riwayat penjualan dan stok saat ini dalam permintaan /recommend.', tags: ['schema', 'request', 'pydantic'] },
  'ai-segoro401/app/schemas.py:RecommendRequest': { summary: 'Skema payload permintaan batch untuk endpoint rekomendasi restok /recommend.', tags: ['schema', 'request', 'pydantic'] },
  'ai-segoro401/app/schemas.py:InsightRequest': { summary: 'Skema payload permintaan untuk endpoint narasi bisnis /insight.', tags: ['schema', 'request', 'pydantic'] },
  'ai-segoro401/app/schemas.py:DailyForecast': { summary: 'Skema prediksi kuantitas penjualan untuk satu tanggal pada horizon 3 hari.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:PredictionInterval': { summary: 'Skema batas bawah, batas atas, dan cakupan interval ketidakpastian prediksi.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:RecentTrend': { summary: 'Skema metrik perbandingan rata-rata penjualan 7 hari terakhir terhadap 7 hari sebelumnya.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:PredictResponse': { summary: 'Skema respons lengkap endpoint /predict mencakup hasil prediksi harian dan peringatan.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:Recommendation': { summary: 'Skema hasil rekomendasi restok dan klasifikasi risiko untuk satu item menu.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:RecommendSummary': { summary: 'Skema ringkasan jumlah menu per status risiko dan total unit restok yang disarankan.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:ModelInfo': { summary: 'Skema metadata model ML yang digunakan pada proses inferensi.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:SkippedItem': { summary: 'Skema item menu yang dilewati saat rekomendasi batch beserta alasannya.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:RecommendResponse': { summary: 'Skema respons superset endpoint /recommend yang kompatibel dengan kontrak mock DS.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:InsightResponse': { summary: 'Skema respons endpoint /insight berisi teks narasi, status validasi, mode, dan latensi.', tags: ['schema', 'response', 'pydantic'] },
  'ai-segoro401/app/schemas.py:horizon_dates_for': { summary: 'Menghasilkan daftar string tanggal ISO untuk horizon prediksi mulai H+1.', tags: ['utility', 'date'] },

  // security.py
  'ai-segoro401/app/security.py:require_api_key': { summary: 'Memverifikasi header X-API-Key terhadap konfigurasi layanan menggunakan secrets.compare_digest.', tags: ['security', 'authentication', 'fastapi'] },

  // text.py
  'ai-segoro401/app/text.py:disclaimer_for': { summary: 'Mengembalikan teks disclaimer yang sesuai dengan label data (simulasi atau riil).', tags: ['utility', 'localization'] },
  'ai-segoro401/app/text.py:fmt_int': { summary: 'Memformat bilangan bulat dengan pemisah ribuan titik ala Indonesia.', tags: ['utility', 'formatting'] },
  'ai-segoro401/app/text.py:fmt_num': { summary: 'Memformat angka desimal menggunakan koma desimal dan titik ribuan ala Indonesia.', tags: ['utility', 'formatting'] },
  'ai-segoro401/app/text.py:fmt_rupiah': { summary: 'Memformat nilai nominal menjadi string mata uang Rupiah (Rp).', tags: ['utility', 'formatting', 'currency'] },

  // test_insight.py
  'ai-segoro401/tests/test_insight.py:FakeLLM': { summary: 'Mock klien LLM untuk menguji alur sukses, retry, fallback, dan circuit breaker pada InsightService.', tags: ['test', 'mock', 'llm'] },

  // training/train.py
  'ai-segoro401/training/train.py:make_lgbm': { summary: 'Membangun pipeline regressor LightGBM untuk prediksi rasio permintaan 3 hari.', tags: ['ml-training', 'lightgbm', 'factory'] },
  'ai-segoro401/training/train.py:make_ridge': { summary: 'Membangun pipeline regresi Ridge dengan StandardScaler sebagai model pembanding.', tags: ['ml-training', 'ridge', 'factory'] },
  'ai-segoro401/training/train.py:load_dataset': { summary: 'Memuat dataset agregasi harian CSV dan menyusun fitur serta target tanpa kebocoran data.', tags: ['ml-training', 'data-loader'] },
  'ai-segoro401/training/train.py:mae': { summary: 'Menghitung metrik Mean Absolute Error (MAE) dari array galat.', tags: ['metrics', 'evaluation'] },
  'ai-segoro401/training/train.py:rmse': { summary: 'Menghitung metrik Root Mean Squared Error (RMSE) dari array galat.', tags: ['metrics', 'evaluation'] },
  'ai-segoro401/training/train.py:metrics': { summary: 'Mengembalikan kamus metrik evaluasi MAE dan RMSE antara nilai aktual dan prediksi.', tags: ['metrics', 'evaluation'] },
  'ai-segoro401/training/train.py:main': { summary: 'Menjalankan alur penuh training: rolling-origin CV, evaluasi holdout, kalibrasi interval, dan ekspor artefak joblib.', tags: ['entry-point', 'ml-training', 'pipeline'] },
  'ai-segoro401/training/train.py:write_markdown_report': { summary: 'Menulis laporan hasil evaluasi CV dan holdout model ke dalam berkas Markdown.', tags: ['reporting', 'markdown', 'ml-training'] },
};

function complexityFromLines(nonEmpty) {
  if (nonEmpty < 50) return 'simple';
  if (nonEmpty <= 200) return 'moderate';
  return 'complex';
}

const nodes = [];
const edges = [];
const nodeIds = new Set();

function addNode(node) {
  if (nodeIds.has(node.id)) throw new Error(`Duplicate node ID: ${node.id}`);
  nodeIds.add(node.id);
  nodes.push(node);
}

for (const res of extract.results) {
  const filePath = res.path;
  const meta = fileMeta[filePath];
  if (!meta) throw new Error(`Missing fileMeta for ${filePath}`);
  const fileNodeId = `file:${filePath}`;
  const fileNode = {
    id: fileNodeId,
    type: 'file',
    name: path.posix.basename(filePath),
    filePath,
    summary: meta.summary,
    tags: meta.tags,
    complexity: complexityFromLines(res.nonEmptyLines),
  };
  if (meta.languageNotes) fileNode.languageNotes = meta.languageNotes;
  addNode(fileNode);

  const isTestFile = filePath.includes('/tests/');
  const exportNames = new Set((res.exports || []).map(e => e.name));

  // Functions
  for (const fn of res.functions || []) {
    const key = `${filePath}:${fn.name}`;
    if (isTestFile && !subMeta[key]) continue;
    const m = subMeta[key];
    if (!m) continue;
    const fnId = `function:${filePath}:${fn.name}`;
    const lineCount = fn.endLine - fn.startLine + 1;
    addNode({
      id: fnId,
      type: 'function',
      name: fn.name,
      filePath,
      lineRange: [fn.startLine, fn.endLine],
      summary: m.summary,
      tags: m.tags,
      complexity: lineCount < 30 ? 'simple' : lineCount <= 100 ? 'moderate' : 'complex',
    });
    edges.push({ source: fileNodeId, target: fnId, type: 'contains', direction: 'forward', weight: 1.0 });
    if (exportNames.has(fn.name)) {
      edges.push({ source: fileNodeId, target: fnId, type: 'exports', direction: 'forward', weight: 0.8 });
    }
  }

  // Classes
  for (const cls of res.classes || []) {
    const key = `${filePath}:${cls.name}`;
    const m = subMeta[key];
    if (!m) continue;
    const clsId = `class:${filePath}:${cls.name}`;
    const lineCount = cls.endLine - cls.startLine + 1;
    addNode({
      id: clsId,
      type: 'class',
      name: cls.name,
      filePath,
      lineRange: [cls.startLine, cls.endLine],
      summary: m.summary,
      tags: m.tags,
      complexity: lineCount < 30 ? 'simple' : lineCount <= 100 ? 'moderate' : 'complex',
    });
    edges.push({ source: fileNodeId, target: clsId, type: 'contains', direction: 'forward', weight: 1.0 });
    if (exportNames.has(cls.name)) {
      edges.push({ source: fileNodeId, target: clsId, type: 'exports', direction: 'forward', weight: 0.8 });
    }
  }
}

// 1:1 import edges from batchImportData
let expectedImports = 0;
let emittedImports = 0;
for (const [srcPath, targets] of Object.entries(input.batchImportData)) {
  expectedImports += targets.length;
  for (const tgtPath of targets) {
    edges.push({
      source: `file:${srcPath}`,
      target: `file:${tgtPath}`,
      type: 'imports',
      direction: 'forward',
      weight: 0.7,
    });
    emittedImports++;
  }
}
if (expectedImports !== emittedImports) {
  throw new Error(`Import count mismatch: ${emittedImports} != ${expectedImports}`);
}

// Inheritance edges
const inheritsPairs = [
  ['class:ai-segoro401/app/insight/llm.py:GeminiClient', 'class:ai-segoro401/app/insight/llm.py:LLMClient'],
  ...[
    'PredictRequest', 'RecommendItem', 'RecommendRequest', 'InsightRequest',
    'DailyForecast', 'PredictionInterval', 'RecentTrend', 'PredictResponse',
    'Recommendation', 'RecommendSummary', 'ModelInfo', 'SkippedItem',
    'RecommendResponse', 'InsightResponse',
  ].map(c => [`class:ai-segoro401/app/schemas.py:${c}`, 'class:ai-segoro401/app/schemas.py:_StrictModel']),
];
for (const [src, tgt] of inheritsPairs) {
  edges.push({ source: src, target: tgt, type: 'inherits', direction: 'forward', weight: 0.9 });
}

// tested_by edges (production -> test)
const testedByPairs = [
  ['file:ai-segoro401/app/advisor.py', 'file:ai-segoro401/tests/test_advisor_and_features.py'],
  ['file:ai-segoro401/app/features.py', 'file:ai-segoro401/tests/test_advisor_and_features.py'],
  ['file:ai-segoro401/app/main.py', 'file:ai-segoro401/tests/test_api.py'],
  ['file:ai-segoro401/app/forecaster.py', 'file:ai-segoro401/tests/test_forecaster.py'],
  ['file:ai-segoro401/app/features.py', 'file:ai-segoro401/tests/test_forecaster.py'],
  ['file:ai-segoro401/app/insight/service.py', 'file:ai-segoro401/tests/test_insight.py'],
  ['file:ai-segoro401/app/insight/validator.py', 'file:ai-segoro401/tests/test_insight.py'],
  ['file:ai-segoro401/app/insight/facts.py', 'file:ai-segoro401/tests/test_insight.py'],
  ['file:ai-segoro401/app/insight/fallback.py', 'file:ai-segoro401/tests/test_insight.py'],
  ['file:ai-segoro401/app/insight/llm.py', 'file:ai-segoro401/tests/test_insight.py'],
];
for (const [src, tgt] of testedByPairs) {
  edges.push({ source: src, target: tgt, type: 'tested_by', direction: 'forward', weight: 0.5 });
}

// Key cross-file call edges
const callPairs = [
  ['function:ai-segoro401/app/main.py:create_app', 'function:ai-segoro401/app/config.py:load_settings'],
  ['function:ai-segoro401/app/main.py:create_app', 'function:ai-segoro401/app/errors.py:install_error_handlers'],
  ['function:ai-segoro401/app/main.py:create_app', 'function:ai-segoro401/app/security.py:require_api_key'],
  ['function:ai-segoro401/app/main.py:_llm_from_settings', 'class:ai-segoro401/app/insight/llm.py:GeminiClient'],
  ['function:ai-segoro401/app/insight/facts.py:build_facts', 'function:ai-segoro401/app/advisor.py:classify_risk'],
  ['function:ai-segoro401/app/insight/facts.py:build_facts', 'function:ai-segoro401/app/advisor.py:restock_qty'],
  ['function:ai-segoro401/app/insight/facts.py:build_facts', 'function:ai-segoro401/app/insight/validator.py:collect_allowed'],
  ['function:ai-segoro401/training/train.py:main', 'function:ai-segoro401/app/features.py:build_features'],
  ['function:ai-segoro401/training/train.py:main', 'function:ai-segoro401/app/features.py:add_targets'],
];
for (const [src, tgt] of callPairs) {
  edges.push({ source: src, target: tgt, type: 'calls', direction: 'forward', weight: 0.8 });
}

// Validate all edges
for (const e of edges) {
  if (e.source === e.target) throw new Error(`Self-referencing edge: ${e.source}`);
  if (!nodeIds.has(e.source)) throw new Error(`Unknown source: ${e.source}`);
  if (!nodeIds.has(e.target)) throw new Error(`Unknown target: ${e.target}`);
}

const nodeCount = nodes.length;
const edgeCount = edges.length;
console.log(`Total nodes: ${nodeCount}, Total edges: ${edgeCount}, Expected/Emitted imports: ${expectedImports}/${emittedImports}`);

if (nodeCount <= 60 && edgeCount <= 120) {
  const outPath = path.join(INTERMEDIATE_DIR, 'batch-2.json');
  fs.writeFileSync(outPath, JSON.stringify({ nodes, edges }, null, 2));
  console.log(`Wrote single file: ${outPath}`);
} else {
  const parts = Math.ceil(Math.max(nodeCount / 60, edgeCount / 120));
  const sortedFiles = input.batchFiles.map(f => f.path).sort();
  const chunkSize = Math.ceil(sortedFiles.length / parts);
  for (let i = 0; i < parts; i++) {
    const fileSet = new Set(sortedFiles.slice(i * chunkSize, (i + 1) * chunkSize));
    const partNodes = nodes.filter(n => fileSet.has(n.filePath));
    const partNodeIds = new Set(partNodes.map(n => n.id));
    const partEdges = edges.filter(e => partNodeIds.has(e.source));
    const outPath = path.join(INTERMEDIATE_DIR, `batch-2-part-${i + 1}.json`);
    fs.writeFileSync(outPath, JSON.stringify({ nodes: partNodes, edges: partEdges }, null, 2));
    console.log(`Wrote part ${i + 1}/${parts}: ${outPath} (nodes: ${partNodes.length}, edges: ${partEdges.length})`);
  }
}
