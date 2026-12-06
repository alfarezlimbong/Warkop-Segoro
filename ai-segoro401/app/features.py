"""Feature engineering untuk prediksi permintaan 3 hari per menu.

Modul ini DIPAKAI BERSAMA oleh pipeline training (training/train.py) dan API (app/forecaster.py)
sehingga tidak ada train/serve skew: kedua sisi memanggil `build_features` yang sama.

Konvensi waktu
--------------
Fitur dihitung pada AKHIR hari `t` (hari `t` sudah lengkap dan ikut dipakai), target adalah total
penjualan hari t+1, t+2, t+3. Ini berbeda dari fitur DS yang memakai shift(1) (hari t tidak ikut);
memakai hari t bukan kebocoran karena target mulai dari t+1.

Target relatif
--------------
Data simulasi memiliki drift kuat (rata-rata penjualan per menu-hari naik ~2x dari Jan ke Jun).
Model pohon dengan target absolut tidak bisa mengekstrapolasi ke level yang belum pernah dilihat,
jadi model memprediksi RASIO terhadap level 14 hari terakhir:  y_3d = ratio * 3 * level.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

HORIZON_DAYS = 3
MIN_HISTORY_DAYS = 14  # jendela terpanjang yang dipakai fitur (m14, lag-13)
MIN_FALLBACK_HISTORY_DAYS = 7  # di bawah ini tidak ada prediksi sama sekali
MAX_HISTORY_DAYS = 120

CATEGORIES = ["Minuman Panas", "Minuman Dingin", "Mie Instan", "Nasi Segoro"]
LEVEL_FLOOR = 0.5  # batas bawah level harian agar rasio tidak meledak untuk menu yang nyaris tidak terjual

# Fitur yang masuk ke model (urutan penting, disimpan di artefak model).
FEATURE_COLUMNS: list[str] = (
    [f"r_l{k}" for k in (0, 1, 2, 3, 6, 13)]  # lag harian relatif terhadap level
    + ["r_m3", "r_m7", "r_s7", "r_s14", "zero_frac14", "log_level"]
    + ["dow_next", "weekend_days_in_window"]
    + [f"cat_{i}" for i in range(len(CATEGORIES))]
)

# Fitur "sadar-toko": memakai total penjualan SEMUA menu pada tanggal yang sama. Total toko jauh lebih
# sedikit noise-nya daripada satu menu, sehingga memperbaiki estimasi level menu (hasil ablation CV:
# MAE 9,44 -> ~7,85). Konsekuensi: hanya valid bila riwayat seluruh menu katalog dikirim sekaligus.
STORE_FEATURE_COLUMNS: list[str] = [
    "store_trend",  # rata-rata 7 hari / 14 hari total toko
    "store_trend3",  # rata-rata 3 hari / 14 hari total toko
    "cat_trend",  # rata-rata 7 hari / 14 hari total kategori
    "menu_share_store14",  # pangsa menu terhadap total toko (14 hari)
    "share_in_cat",  # rata-rata 7 hari menu / rata-rata 7 hari total kategori
]
FEATURE_COLUMNS_STORE: list[str] = FEATURE_COLUMNS + STORE_FEATURE_COLUMNS
_EPS = 1e-6


def _add_store_features(d: pd.DataFrame, out: pd.DataFrame, m7: pd.Series, m14: pd.Series) -> None:
    """Hitung fitur toko/kategori in-place pada ``out`` (indeks sama dengan ``d``)."""
    tot = d.groupby("date")["daily_qty"].sum().sort_index()
    s3, s7, s14 = (tot.rolling(w, min_periods=w).mean() for w in (3, 7, 14))
    ds14 = d["date"].map(s14).clip(lower=_EPS)
    out["store_trend"] = d["date"].map(s7) / ds14
    out["store_trend3"] = d["date"].map(s3) / ds14

    cat_tot = d.groupby(["category", "date"])["daily_qty"].sum().sort_index()
    cg = cat_tot.groupby(level=0)
    c7 = cg.rolling(7, min_periods=7).mean().reset_index(level=0, drop=True)
    c14 = cg.rolling(14, min_periods=14).mean().reset_index(level=0, drop=True)
    cat_idx = pd.MultiIndex.from_arrays([d["category"], d["date"]])
    dc7 = pd.Series(c7.reindex(cat_idx).to_numpy(), index=d.index)
    dc14 = pd.Series(c14.reindex(cat_idx).to_numpy(), index=d.index)
    out["cat_trend"] = dc7 / dc14.clip(lower=_EPS)
    out["menu_share_store14"] = m14 / ds14
    out["share_in_cat"] = m7 / dc7.clip(lower=_EPS)


def _grouped_rolling(g: "pd.core.groupby.SeriesGroupBy", window: int, how: str) -> pd.Series:
    rolled = g.rolling(window, min_periods=window)
    out = getattr(rolled, how)()
    return out.reset_index(level=0, drop=True).sort_index()


def build_features(df: pd.DataFrame, store_aware: bool = False) -> pd.DataFrame:
    """Hitung fitur untuk setiap baris (menu_id, date).

    Parameters
    ----------
    df : DataFrame dengan kolom ``menu_id``, ``date`` (datetime64), ``daily_qty`` (numerik) dan
         ``category``. Untuk setiap menu, tanggal HARUS berurutan harian tanpa celah.
    store_aware : bila True, tambahkan ``STORE_FEATURE_COLUMNS``. ``df`` WAJIB memuat seluruh menu
         katalog untuk rentang tanggal yang sama (total toko dihitung dari seluruh menu di ``df``).

    Returns
    -------
    DataFrame dengan indeks sama seperti ``df`` berisi ``FEATURE_COLUMNS`` (+ ``STORE_FEATURE_COLUMNS``)
    + ``level`` + ``m7`` + ``m14``. Baris dengan riwayat < MIN_HISTORY_DAYS berisi NaN.
    """
    d = df[["menu_id", "date", "daily_qty", "category"]].copy()
    d["date"] = pd.to_datetime(d["date"])
    d["daily_qty"] = d["daily_qty"].astype(float)
    d = d.sort_values(["menu_id", "date"])

    g = d.groupby("menu_id", sort=False)["daily_qty"]
    out = pd.DataFrame(index=d.index)

    lags = {k: g.shift(k) for k in (0, 1, 2, 3, 6, 13)}
    m3 = _grouped_rolling(g, 3, "mean")
    m7 = _grouped_rolling(g, 7, "mean")
    m14 = _grouped_rolling(g, 14, "mean")
    s7 = _grouped_rolling(g, 7, "std")
    s14 = _grouped_rolling(g, 14, "std")
    zero = (d["daily_qty"] == 0).astype(float).groupby(d["menu_id"], sort=False)
    zero_frac14 = _grouped_rolling(zero, 14, "mean")

    level = m14.clip(lower=LEVEL_FLOOR)
    for k, s in lags.items():
        out[f"r_l{k}"] = s / level
    out["r_m3"] = m3 / level
    out["r_m7"] = m7 / level
    out["r_s7"] = s7 / level
    out["r_s14"] = s14 / level
    out["zero_frac14"] = zero_frac14
    out["log_level"] = np.log(level)

    nxt = d["date"] + pd.Timedelta(days=1)
    out["dow_next"] = nxt.dt.dayofweek.astype(float)
    wk = sum(((d["date"] + pd.Timedelta(days=k)).dt.dayofweek >= 5).astype(float) for k in (1, 2, 3))
    out["weekend_days_in_window"] = wk
    for i, name in enumerate(CATEGORIES):
        out[f"cat_{i}"] = (d["category"] == name).astype(float)

    out["level"] = level
    out["m7"] = m7
    out["m14"] = m14
    if store_aware:
        _add_store_features(d, out, m7, m14)
    # Riwayat kurang dari MIN_HISTORY_DAYS -> m14 NaN -> seluruh fitur relatif NaN (tidak diprediksi model)
    return out.reindex(df.index)


def add_targets(df: pd.DataFrame) -> pd.Series:
    """Total penjualan t+1..t+3 per baris (NaN bila jendela melewati akhir data)."""
    d = df[["menu_id", "date", "daily_qty"]].sort_values(["menu_id", "date"])
    g = d.groupby("menu_id", sort=False)["daily_qty"]
    y3 = g.shift(-1) + g.shift(-2) + g.shift(-3)
    return y3.reindex(df.index)


def history_to_frame(menu_id: str, category: str, as_of_date, qty: list[float]) -> pd.DataFrame:
    """Ubah daftar penjualan harian (urut lama -> baru, elemen terakhir = as_of_date) menjadi DataFrame."""
    n = len(qty)
    end = pd.Timestamp(as_of_date)
    dates = pd.date_range(end=end, periods=n, freq="D")
    return pd.DataFrame(
        {"menu_id": menu_id, "date": dates, "daily_qty": np.asarray(qty, dtype=float), "category": category}
    )
