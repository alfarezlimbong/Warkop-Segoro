"""Paritas train/serve, perilaku tier, dan sanity prediksi."""

from datetime import date

import numpy as np
import pandas as pd
import pytest

from app.features import FEATURE_COLUMNS_STORE, build_features
from app.forecaster import InsufficientHistory
from tests.conftest import history_until


def test_train_serve_parity_tier1(forecaster, daily_df):
    """Prediksi via jalur API (riwayat 14 hari) == prediksi model pada fitur dari seluruh deret data."""
    feats = build_features(daily_df, store_aware=True)
    for as_of in ("2023-03-15", "2023-05-30", "2023-06-27"):
        rows = (daily_df["date"] == pd.Timestamp(as_of)).to_numpy()
        X = feats.loc[rows, FEATURE_COLUMNS_STORE].astype(float)
        assert not X.isna().to_numpy().any()
        expected = np.clip(forecaster.t1["model"].predict(X), 0, None) * 3.0 * feats.loc[rows, "level"].to_numpy()
        expected = dict(zip(daily_df.loc[rows, "menu_id"], np.round(expected, 1)))

        got, warnings = forecaster.predict_batch(date.fromisoformat(as_of), history_until(daily_df, as_of))
        assert warnings == []
        for m, f in got.items():
            assert f.model_used == forecaster.t1["name"] and f.input_quality == "lengkap"
            assert f.predicted_3d == pytest.approx(expected[m], abs=1e-9), (as_of, m)


def test_history_longer_than_14_days_gives_identical_result(forecaster, daily_df):
    """Fitur hanya memakai 14 hari terakhir: riwayat lebih panjang tidak boleh mengubah hasil."""
    as_of = date(2023, 6, 30)
    short, _ = forecaster.predict_batch(as_of, history_until(daily_df, "2023-06-30", 14))
    long_, _ = forecaster.predict_batch(as_of, history_until(daily_df, "2023-06-30", 120))
    assert {m: f.predicted_3d for m, f in short.items()} == {m: f.predicted_3d for m, f in long_.items()}


def test_predictions_non_negative_and_sane(forecaster, daily_df):
    got, _ = forecaster.predict_batch(date(2023, 6, 30), history_until(daily_df, "2023-06-30"))
    assert len(got) == 30
    for f in got.values():
        assert f.predicted_3d >= 0
        assert sum(f.daily) == pytest.approx(f.predicted_3d, abs=1e-6)
        lo, hi = f.interval
        assert 0 <= lo <= f.predicted_3d <= hi
    # skala wajar terhadap level terkini (3 x rata-rata harian terakhir)
    for m, q in history_until(daily_df, "2023-06-30", 14).items():
        assert got[m].predicted_3d < 3 * max(q) * 1.5 + 5


def test_partial_batch_falls_back_to_single_menu_model(forecaster, daily_df):
    h = history_until(daily_df, "2023-06-30")
    subset = {k: h[k] for k in list(h)[:5]}
    got, warnings = forecaster.predict_batch(date(2023, 6, 30), subset)
    assert len(warnings) == 1 and "SEMUA menu" in warnings[0]
    assert all(f.model_used == forecaster.t2["name"] and f.input_quality == "sebagian" for f in got.values())


def test_short_history_uses_moving_average_without_interval(forecaster):
    f = forecaster.predict_one("MNU-001", date(2023, 6, 30), [10, 12, 8, 11, 9, 13, 10, 12, 9, 10])
    assert f.model_used == "moving_average_short_history" and f.input_quality == "riwayat_pendek"
    assert f.interval is None and f.warnings
    assert f.predicted_3d == pytest.approx(3 * np.mean([10, 12, 8, 11, 9, 13, 10, 12, 9, 10]), abs=0.05)


@pytest.mark.parametrize("n", [0, 1, 6])
def test_too_short_history_rejected(forecaster, n):
    with pytest.raises(InsufficientHistory):
        forecaster.predict_one("MNU-001", date(2023, 6, 30), [5.0] * n)


def test_all_zero_history_predicts_zero_with_warning(forecaster):
    f = forecaster.predict_one("MNU-001", date(2023, 6, 30), [0.0] * 20)
    assert f.predicted_3d == 0.0 and f.warnings


def test_trend_fields(forecaster):
    qty = [10.0] * 7 + [20.0] * 7
    f = forecaster.predict_one("MNU-001", date(2023, 6, 30), qty)
    assert f.recent_7d_avg == 20.0 and f.prev_7d_avg == 10.0 and f.trend_pct == 100.0


def test_store_aware_beats_naive_on_holdout(forecaster, daily_df):
    """Sanity jangka panjang: model tier 1 pada periode test lebih baik dari baseline 3 x rata-rata 14 hari
    (model produksi dilatih ulang dengan data test, jadi ini bukan evaluasi independen - hanya deteksi regresi
    fungsional; metrik independen ada di models/metrics.json)."""
    errs_model, errs_base = [], []
    for as_of in pd.date_range("2023-06-01", "2023-06-27", freq="3D"):
        got, _ = forecaster.predict_batch(as_of.date(), history_until(daily_df, as_of.strftime("%Y-%m-%d")))
        for m, f in got.items():
            g = daily_df[(daily_df.menu_id == m)].set_index("date")["daily_qty"]
            y = g.loc[as_of + pd.Timedelta(days=1) : as_of + pd.Timedelta(days=3)].sum()
            q = history_until(daily_df, as_of.strftime("%Y-%m-%d"))[m]
            errs_model.append(abs(y - f.predicted_3d))
            errs_base.append(abs(y - 3 * np.mean(q)))
    assert np.mean(errs_model) < np.mean(errs_base)
