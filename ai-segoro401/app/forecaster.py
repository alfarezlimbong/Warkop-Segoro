"""Inferensi prediksi permintaan 3 hari. Memilih tier model berdasarkan kelengkapan input:

* Tier 1  - riwayat SEMUA menu katalog (masing-masing >= 14 hari) -> LightGBM sadar-toko (`lgbm_store`).
* Tier 2  - satu menu dengan >= 14 hari                              -> model satu-menu terbaik menurut CV
                                                                       (saat ini rata-rata 14 hari x 3).
* Tier 3  - 7-13 hari                                                -> rata-rata hari tersedia x 3, tanpa interval.
* < 7 hari / kosong                                                  -> DITOLAK (InsufficientHistory), tidak ada prediksi palsu.

Fitur dihitung dengan `app.features.build_features` yang sama dengan pipeline training (tanpa train/serve skew).
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from app.catalog import Catalog
from app.features import (
    FEATURE_COLUMNS,
    FEATURE_COLUMNS_STORE,
    HORIZON_DAYS,
    MIN_FALLBACK_HISTORY_DAYS,
    MIN_HISTORY_DAYS,
    build_features,
    history_to_frame,
)

log = logging.getLogger("ae.forecaster")

MODEL_LABELS = {
    "lgbm_store": "LightGBM sadar-toko (target relatif, riwayat semua menu)",
    "ridge_store": "Ridge sadar-toko (target relatif, riwayat semua menu)",
    "lgbm_menu": "LightGBM satu menu (target relatif)",
    "ridge_menu": "Ridge satu menu (target relatif)",
    "baseline_mean14": "Rata-rata bergerak 14 hari x 3",
    "moving_average_short_history": "Rata-rata bergerak riwayat pendek x 3 (7-13 hari)",
}


class InsufficientHistory(ValueError):
    def __init__(self, menu_id: str, n: int):
        super().__init__(
            f"Riwayat penjualan menu {menu_id} hanya {n} hari; minimal {MIN_FALLBACK_HISTORY_DAYS} hari "
            f"({MIN_HISTORY_DAYS} hari untuk prediksi penuh)."
        )
        self.menu_id, self.n = menu_id, n


@dataclass
class Forecast:
    menu_id: str
    predicted_3d: float  # sudah dibulatkan 1 desimal
    daily: list[float]
    interval: tuple[float, float] | None
    model_used: str
    input_quality: str  # lengkap | sebagian | riwayat_pendek
    recent_7d_avg: float
    prev_7d_avg: float | None
    trend_pct: float | None
    warnings: list[str] = field(default_factory=list)


def split_daily(total_1dp: float) -> list[float]:
    d = round(total_1dp / HORIZON_DAYS, 1)
    return [d, d, round(total_1dp - 2 * d, 1)]


class Forecaster:
    def __init__(self, model_path: Path, catalog: Catalog):
        self.catalog = catalog
        self.artifact = joblib.load(model_path)
        self._check_libs()
        self.t1 = self.artifact["tier1"]
        self.t2 = self.artifact["tier2"]
        self.intervals = self.artifact["intervals"]
        self.level_floor = float(self.artifact["level_floor"])

    # ---------------------------------------------------------------- info
    def _check_libs(self) -> None:
        import lightgbm
        import sklearn

        trained = self.artifact.get("libs", {})
        now = {"scikit-learn": sklearn.__version__, "lightgbm": lightgbm.__version__}
        for k, v in now.items():
            if trained.get(k) and trained[k] != v:
                log.warning("Versi %s saat inferensi (%s) berbeda dari saat training (%s)", k, v, trained[k])

    @property
    def version(self) -> str:
        return str(self.artifact["model_version"])

    def info(self) -> dict:
        a = self.artifact
        return {
            "model_version": a["model_version"],
            "trained_at": a["trained_at"],
            "data_through": a["data_through"],
            "horizon_days": a["horizon_days"],
            "min_history_days": a["min_history_days"],
            "tiers": {
                "tier1_all_menus": {"name": self.t1["name"], "label": MODEL_LABELS.get(self.t1["name"], self.t1["name"])},
                "tier2_single_menu": {"name": self.t2["name"], "label": MODEL_LABELS.get(self.t2["name"], self.t2["name"])},
                "tier3_short_history": {"name": "moving_average_short_history", "label": MODEL_LABELS["moving_average_short_history"]},
            },
            "evaluation": a["evaluation"],
            "libs": a["libs"],
        }

    # ---------------------------------------------------------------- helpers
    def _interval(self, tier_key: str, y: float) -> tuple[float, float] | None:
        iv = self.intervals.get(tier_key)
        if not iv:
            return None
        s = math.sqrt(max(y, 1.0))
        return round(max(0.0, y + iv["z_lo"] * s), 1), round(y + iv["z_hi"] * s, 1)

    @staticmethod
    def _trend(qty: list[float]) -> tuple[float, float | None, float | None]:
        recent = float(np.mean(qty[-7:]))
        prev = float(np.mean(qty[-14:-7])) if len(qty) >= 14 else None
        pct = round(100.0 * (recent - prev) / prev, 1) if prev and prev > 0 else None
        return round(recent, 1), (round(prev, 1) if prev is not None else None), pct

    def _make(self, menu_id: str, y_raw: float, tier_key: str | None, model_used: str, quality: str, qty: list[float], warnings: list[str]) -> Forecast:
        y = round(max(0.0, float(y_raw)), 1)
        recent, prev, pct = self._trend(qty)
        return Forecast(
            menu_id=menu_id,
            predicted_3d=y,
            daily=split_daily(y),
            interval=self._interval(tier_key, y) if tier_key else None,
            model_used=model_used,
            input_quality=quality,
            recent_7d_avg=recent,
            prev_7d_avg=prev,
            trend_pct=pct,
            warnings=list(warnings),
        )

    # ---------------------------------------------------------------- tier 2 / 3 (satu menu)
    def _predict_single_menu(self, menu_id: str, as_of: date, qty: list[float], extra_warnings: list[str] | None = None) -> Forecast:
        warnings = list(extra_warnings or [])
        n = len(qty)
        if n < MIN_FALLBACK_HISTORY_DAYS:
            raise InsufficientHistory(menu_id, n)
        if n < MIN_HISTORY_DAYS:
            y = 3.0 * float(np.mean(qty))
            warnings.append(
                f"Riwayat hanya {n} hari (< {MIN_HISTORY_DAYS}): memakai rata-rata sederhana, tanpa interval prediksi; hasil kurang andal."
            )
            return self._make(menu_id, y, None, "moving_average_short_history", "riwayat_pendek", qty, warnings)

        last14 = qty[-MIN_HISTORY_DAYS:]
        if float(np.sum(last14)) == 0.0:
            warnings.append("Tidak ada penjualan dalam 14 hari terakhir: estimasi 0 unit.")
            return self._make(menu_id, 0.0, "tier2", self.t2["name"], "sebagian", qty, warnings)
        if self.t2["kind"] == "baseline":
            y = 3.0 * float(np.mean(last14))
        else:
            cat = self.catalog.get(menu_id).category  # type: ignore[union-attr]
            frame = history_to_frame(menu_id, cat, as_of, last14)
            feats = build_features(frame, store_aware=False).iloc[-1]
            X = feats[self.t2["features"]].to_frame().T.astype(float)
            y = float(max(0.0, self.t2["model"].predict(X)[0])) * 3.0 * float(feats["level"])
        return self._make(menu_id, y, "tier2", self.t2["name"], "sebagian", qty, warnings)

    def predict_one(self, menu_id: str, as_of: date, qty: list[float]) -> Forecast:
        return self._predict_single_menu(menu_id, as_of, qty)

    # ---------------------------------------------------------------- tier 1 (semua menu)
    def predict_batch(self, as_of: date, series: dict[str, list[float]]) -> tuple[dict[str, Forecast], list[str]]:
        """Kembalikan (forecast per menu, peringatan tingkat-batch). `series` berisi menu_id valid katalog."""
        batch_warnings: list[str] = []
        full_set = set(series) == set(self.catalog.menu_ids)
        all_long = all(len(q) >= MIN_HISTORY_DAYS for q in series.values())

        if full_set and all_long:
            out = self._predict_tier1(as_of, series)
            if out is not None:
                return out, batch_warnings
            batch_warnings.append("Fitur model penuh tidak dapat dihitung; memakai model satu-menu.")
        else:
            missing = sorted(set(self.catalog.menu_ids) - set(series))
            short = sorted(m for m, q in series.items() if len(q) < MIN_HISTORY_DAYS)
            reasons = []
            if missing:
                reasons.append(f"{len(missing)} menu katalog tidak dikirim")
            if short:
                reasons.append(f"{len(short)} menu berriwayat < {MIN_HISTORY_DAYS} hari")
            batch_warnings.append(
                "Model penuh (sadar-toko) membutuhkan riwayat SEMUA menu katalog masing-masing >= "
                f"{MIN_HISTORY_DAYS} hari ({'; '.join(reasons)}). Memakai model satu-menu yang lebih sederhana."
            )

        out = {}
        for m, q in series.items():
            out[m] = self._predict_single_menu(m, as_of, q)
        return out, batch_warnings

    def _predict_tier1(self, as_of: date, series: dict[str, list[float]]) -> dict[str, Forecast] | None:
        frames = []
        for m, q in series.items():
            cat = self.catalog.get(m).category  # type: ignore[union-attr]
            frames.append(history_to_frame(m, cat, as_of, q[-MIN_HISTORY_DAYS:]))
        frame = pd.concat(frames, ignore_index=True)
        feats = build_features(frame, store_aware=True)
        last = frame["date"] == pd.Timestamp(as_of)
        X = feats.loc[last, self.t1["features"]].astype(float)
        if X.isna().to_numpy().any() or not np.isfinite(X.to_numpy()).all():
            return None
        ratio = np.clip(self.t1["model"].predict(X), 0.0, None)
        levels = feats.loc[last, "level"].to_numpy(dtype=float)
        y = ratio * 3.0 * levels
        out: dict[str, Forecast] = {}
        for menu_id, y_i in zip(frame.loc[last, "menu_id"], y):
            qty = series[menu_id]
            warn: list[str] = []
            if float(np.sum(qty[-MIN_HISTORY_DAYS:])) == 0.0:
                y_i = 0.0
                warn.append("Tidak ada penjualan dalam 14 hari terakhir: estimasi 0 unit.")
            out[menu_id] = self._make(menu_id, y_i, "tier1", self.t1["name"], "lengkap", qty, warn)
        return out


__all__ = ["Forecaster", "Forecast", "InsufficientHistory", "MODEL_LABELS", "FEATURE_COLUMNS", "FEATURE_COLUMNS_STORE"]
