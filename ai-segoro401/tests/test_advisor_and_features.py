"""Smart Stock Advisor (RST-01..04 dari DS), konsistensi dengan mock DS, dan sifat kausal fitur (anti-leakage)."""

import math

import numpy as np
import pandas as pd
import pytest

from app import advisor
from app.features import FEATURE_COLUMNS_STORE, add_targets, build_features


# ------------------------------------------------------------------------------------------ advisor
def test_restock_cases_from_ds_edge_cases(edge_cases):
    for case in edge_cases["restock_logic_cases"]:
        i = case["input"]
        r = advisor.restock_qty(i["predicted_3d_qty"], i["safety_stock"], i["current_stock"])
        s = advisor.classify_risk(i["current_stock"], i["predicted_3d_qty"], i["safety_stock"])
        assert r == case["expected_recommended_restock"], case["case_id"]
        assert s == case["expected_risk_status"], case["case_id"]


def test_advisor_matches_every_row_of_ds_mock(mock_response):
    """Advisor kita harus menghasilkan angka identik dengan mock DS yang dipakai UI FS (30 menu, 10/10/10)."""
    assert len(mock_response["recommendations"]) == 30
    for r in mock_response["recommendations"]:
        assert advisor.restock_qty(r["predicted_3d_qty"], r["safety_stock"], r["current_stock"]) == r["recommended_restock"], r["menu_id"]
        assert advisor.classify_risk(r["current_stock"], r["predicted_3d_qty"], r["safety_stock"]) == r["risk_status"], r["menu_id"]
        unit = r["unit"]
        basis = advisor.calculation_basis(r["predicted_3d_qty"], r["safety_stock"], r["current_stock"], r["recommended_restock"], unit)
        assert basis == r["calculation_basis"]


@pytest.mark.parametrize("seed", range(5))
def test_restock_property_never_negative_and_matches_formula(seed):
    rng = np.random.default_rng(seed)
    for _ in range(500):
        pred = round(float(rng.uniform(0, 120)), 1)
        safety = int(rng.integers(0, 60))
        cur = int(rng.integers(0, 300))
        r = advisor.restock_qty(pred, safety, cur)
        assert r >= 0 and isinstance(r, int)
        assert r == max(0, math.ceil(pred) + safety - cur)
        # setelah restok sebesar r, stok mencapai kebutuhan 3 hari + stok aman (bila r > 0)
        if r > 0:
            assert cur + r == math.ceil(pred) + safety
        assert advisor.classify_risk(cur, pred, safety) in {"KRITIS", "WASPADA", "AMAN"}


def test_stock_zero_with_demand_is_critical_and_restocks_full_need():
    assert advisor.classify_risk(0, 36.4, 29) == "KRITIS"
    assert advisor.restock_qty(36.4, 29, 0) == 37 + 29


def test_float_artifacts_do_not_inflate_ceil():
    assert advisor.restock_qty(30.000000000000004, 10, 0) == 40  # bukan 41
    assert advisor.restock_qty(43.8, 16, 10) == 50


# ------------------------------------------------------------------------------------------ features
def test_features_are_causal(daily_df):
    """Mengubah data pada hari > t tidak boleh mengubah fitur pada hari t (tidak ada kebocoran masa depan)."""
    base = build_features(daily_df, store_aware=True)
    cut = pd.Timestamp("2023-05-10")
    mutated = daily_df.copy()
    mutated.loc[mutated["date"] > cut, "daily_qty"] = mutated.loc[mutated["date"] > cut, "daily_qty"] * 7 + 13
    after = build_features(mutated, store_aware=True)
    rows = (daily_df["date"] <= cut).to_numpy()
    cols = FEATURE_COLUMNS_STORE + ["level", "m7", "m14"]
    pd.testing.assert_frame_equal(base.loc[rows, cols], after.loc[rows, cols])


def test_target_is_sum_of_next_three_days_and_matches_ds(daily_df):
    y3 = add_targets(daily_df)
    ok = (daily_df["target_next_3d_qty"] >= 0) & y3.notna()
    assert (daily_df.loc[ok, "target_next_3d_qty"].to_numpy() == y3[ok].to_numpy()).all()
    # 3 hari terakhir tiap menu tidak punya target (jendela melewati akhir data)
    assert y3.isna().sum() == 3 * daily_df["menu_id"].nunique()


def test_features_nan_when_history_shorter_than_14(daily_df):
    f = build_features(daily_df, store_aware=True)
    first13 = (daily_df["date"] < daily_df["date"].min() + pd.Timedelta(days=13)).to_numpy()
    assert f.loc[first13, "m14"].isna().all()
    assert f.loc[~first13, "m14"].notna().all()


def test_store_features_have_sane_ranges(daily_df):
    f = build_features(daily_df, store_aware=True).dropna()
    assert np.isclose(f.groupby(daily_df.loc[f.index, "date"])["menu_share_store14"].sum(), 1.0, atol=1e-9).all()
    assert (f["store_trend"] > 0).all() and (f["cat_trend"] > 0).all()
