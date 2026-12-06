"""Uji kontrak & validasi API (FastAPI TestClient), memakai skenario ERR-01..04 dari DS dan mock DS sebagai kontrak."""

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import load_settings
from app.main import create_app
from tests.conftest import history_until


def make_client(**overrides) -> TestClient:
    values = {"llm_provider": "none", "gemini_api_key": "", "service_api_key": "", **overrides}
    return TestClient(create_app(replace(load_settings(), **values)))


@pytest.fixture(scope="module")
def client():
    with make_client() as c:
        yield c


@pytest.fixture(scope="module")
def hist(daily_df):
    return history_until(daily_df, "2023-06-30", 14)


@pytest.fixture(scope="module")
def stock(mock_response):
    return {r["menu_id"]: r["current_stock"] for r in mock_response["recommendations"]}


def full_body(hist, stock, **extra):
    return {"as_of_date": "2023-06-30", "items": [{"menu_id": m, "recent_daily_qty": h, "current_stock": stock[m]} for m, h in hist.items()], **extra}


def assert_error(resp, status=422, code=None):
    assert resp.status_code == status, resp.text
    body = resp.json()
    assert body["status"] == "error" and {"code", "message", "details"} <= set(body["error"])
    if code:
        assert body["error"]["code"] == code
    return body["error"]


# ------------------------------------------------------------------------------------------ sistem
def test_health_and_openapi(client):
    h = client.get("/health").json()
    assert h["status"] == "ok" and h["model_loaded"] is True and h["llm"]["configured"] is False
    spec = client.get("/openapi.json").json()
    for path in ("/api/v1/predict", "/api/v1/recommend", "/api/v1/insight", "/health"):
        assert path in spec["paths"], path
    assert client.get("/docs").status_code == 200


def test_unknown_route_uses_error_envelope(client):
    assert_error(client.get("/tidak-ada"), 404, "http_404")
    assert_error(client.get("/api/v1/predict"), 405, "http_405")


def test_model_info_and_catalog(client):
    info = client.get("/api/v1/model-info").json()
    assert info["evaluation"]["tier1"]["mae"] < info["evaluation"]["baseline_ds"]["mae"]
    cat = client.get("/api/v1/catalog").json()
    assert cat["total_menu"] == 30 and cat["menus"][0]["menu_id"] == "MNU-001"


# ------------------------------------------------------------------------------------------ auth
def test_api_key_enforced_when_configured(hist):
    with make_client(service_api_key="rahasia-test") as c:
        body = {"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": hist["MNU-001"]}
        assert_error(c.post("/api/v1/predict", json=body), 401, "unauthorized")
        assert_error(c.post("/api/v1/predict", json=body, headers={"X-API-Key": "salah"}), 401, "unauthorized")
        assert c.post("/api/v1/predict", json=body, headers={"X-API-Key": "rahasia-test"}).status_code == 200
        assert c.get("/health").status_code == 200  # health tetap terbuka
        assert c.get("/health").json()["auth_required"] is True


# ------------------------------------------------------------------------------------------ /predict
def test_predict_ok(client, hist):
    r = client.post("/api/v1/predict", json={"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": hist["MNU-001"]})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["menu_name"] == "White Kopi" and j["horizon_dates"] == ["2023-07-01", "2023-07-02", "2023-07-03"]
    assert j["predicted_3d_qty"] >= 0 and abs(sum(d["predicted_qty"] for d in j["daily_forecast"]) - j["predicted_3d_qty"]) < 1e-6
    assert j["model_used"] == "baseline_mean14" and j["input_quality"] == "sebagian"
    assert j["data_label"] == "simulasi" and "simulasi" in j["disclaimer"]
    assert j["prediction_interval"]["low"] <= j["predicted_3d_qty"] <= j["prediction_interval"]["high"]


@pytest.mark.parametrize("case_id", ["ERR-01", "ERR-02", "ERR-03", "ERR-04"])
def test_ds_invalid_payload_cases(client, edge_cases, case_id):
    case = next(c for c in edge_cases["invalid_api_payload_cases"] if c["case_id"] == case_id)
    r = client.post("/api/v1/predict", json=case["payload"])
    assert r.status_code in case["expected_http_status"], (case_id, r.status_code, r.text)
    err = assert_error(r, r.status_code)
    assert err["message"] and "Traceback" not in r.text


def test_predict_error_messages_are_specific(client, hist):
    ok = {"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": hist["MNU-001"]}
    # tanpa menu / tanpa tanggal
    for missing in ("menu_id", "as_of_date", "recent_daily_qty"):
        body = {k: v for k, v in ok.items() if k != missing}
        err = assert_error(client.post("/api/v1/predict", json=body), 422, "validation_error")
        assert any(missing in d["field"] for d in err["details"])
    # kuantitas negatif menyebut indeksnya
    err = assert_error(client.post("/api/v1/predict", json={**ok, "recent_daily_qty": [5, -2, 4] + [3] * 11}), 422)
    assert "negatif" in err["details"][0]["message"] and "[1]" in err["details"][0]["message"]
    # format tanggal & tanggal mustahil
    for bad in ("31-02-2023", "2023-02-31", "2023/06/30", "30 Juni 2023", "", 20230630):
        assert_error(client.post("/api/v1/predict", json={**ok, "as_of_date": bad}), 422, "validation_error")
    # bukan angka / NaN-like / terlalu besar / tipe salah
    for bad in ([["5"] + [3] * 13], [[None] + [3] * 13], [[True] + [3] * 13], [[1e9] + [3] * 13], ["abc"], [{"a": 1}]):
        assert_error(client.post("/api/v1/predict", json={**ok, "recent_daily_qty": bad[0]}), 422, "validation_error")
    # kolom asing ditolak (typo tidak diam-diam diabaikan)
    assert_error(client.post("/api/v1/predict", json={**ok, "menu": "MNU-001"}), 422, "validation_error")
    # body bukan JSON / array
    assert client.post("/api/v1/predict", content=b"{bukan json", headers={"Content-Type": "application/json"}).status_code == 422
    # menu tidak dikenal
    assert_error(client.post("/api/v1/predict", json={**ok, "menu_id": "MNU-999"}), 422, "unknown_menu_id")
    # riwayat terlalu pendek -> ditolak, bukan angka karangan
    assert_error(client.post("/api/v1/predict", json={**ok, "recent_daily_qty": [5, 6, 4]}), 422, "insufficient_history")


def test_predict_short_history_7_to_13_days_is_flagged(client):
    r = client.post("/api/v1/predict", json={"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": [10] * 9})
    j = r.json()
    assert r.status_code == 200 and j["input_quality"] == "riwayat_pendek" and j["prediction_interval"] is None and j["warnings"]


def test_predict_label_riil_changes_disclaimer(client, hist):
    j = client.post("/api/v1/predict", json={"menu_id": "MNU-001", "as_of_date": "2023-06-30", "recent_daily_qty": hist["MNU-001"], "data_label": "riil"}).json()
    assert j["data_label"] == "riil" and "simulasi" not in j["disclaimer"]


# ------------------------------------------------------------------------------------------ /recommend
def test_recommend_contract_is_superset_of_ds_mock(client, hist, stock, mock_response):
    r = client.post("/api/v1/recommend", json=full_body(hist, stock))
    assert r.status_code == 200, r.text
    j = r.json()
    assert set(mock_response) <= set(j)  # semua key level atas pada mock ada
    assert set(mock_response["recommendations"][0]) <= set(j["recommendations"][0])
    assert set(mock_response["summary"]) <= set(j["summary"])
    assert j["horizon_dates"] == mock_response["horizon_dates"] and j["as_of_date"] == mock_response["as_of_date"]
    assert [x["menu_id"] for x in j["recommendations"]] == [x["menu_id"] for x in mock_response["recommendations"]]
    # tipe field sama dengan mock
    for k, v in mock_response["recommendations"][0].items():
        assert type(j["recommendations"][0][k]) is type(v), k


def test_recommend_numbers_are_traceable_and_consistent(client, hist, stock):
    j = client.post("/api/v1/recommend", json=full_body(hist, stock)).json()
    assert j["model_info"]["tier"] == "tier1_all_menus" and j["warnings"] == []
    s = j["summary"]
    assert s["total_menu"] == 30 and s["menu_kritis"] + s["menu_waspada"] + s["menu_aman"] == 30
    assert s["total_unit_restock"] == sum(r["recommended_restock"] for r in j["recommendations"])
    import math

    for r in j["recommendations"]:
        assert r["recommended_restock"] == max(0, math.ceil(r["predicted_3d_qty"]) + r["safety_stock"] - r["current_stock"])
        assert r["calculation_basis"] == f"max(0, ceil({r['predicted_3d_qty']}) + {r['safety_stock']} - {r['current_stock']}) = {r['recommended_restock']} {r['unit']}"
        assert r["below_forecast_demand"] == (r["current_stock"] < r["predicted_3d_qty"])
        assert r["model_used"] == "lgbm_store" and r["input_quality"] == "lengkap"
        assert r["data_label"] == "simulasi"


def test_recommend_is_deterministic(client, hist, stock):
    a = client.post("/api/v1/recommend", json=full_body(hist, stock)).json()
    b = client.post("/api/v1/recommend", json=full_body(hist, stock)).json()
    assert a == b


def test_recommend_stock_edge_cases(client, hist, stock):
    """Stok jauh lebih besar -> restok 0 (bukan negatif); stok 0 -> restok penuh; safety override dipakai."""
    body = full_body(hist, stock)
    body["items"][0]["current_stock"] = 100000
    body["items"][1]["current_stock"] = 0
    body["items"][2]["safety_stock"] = 500
    j = client.post("/api/v1/recommend", json=body).json()
    r0, r1, r2 = j["recommendations"][:3]
    assert r0["recommended_restock"] == 0 and r0["risk_status"] == "AMAN"
    assert r1["risk_status"] == "KRITIS" and r1["recommended_restock"] > r1["safety_stock"]
    assert r2["safety_stock"] == 500 and r2["recommended_restock"] >= 500 - r2["current_stock"]


def test_recommend_missing_stock_gives_no_invented_number(client, hist, stock):
    body = full_body(hist, stock)
    body["items"][0].pop("current_stock")
    j = client.post("/api/v1/recommend", json=body).json()
    r0 = j["recommendations"][0]
    assert r0["recommended_restock"] is None and r0["risk_status"] == "DATA_TIDAK_LENGKAP" and r0["below_forecast_demand"] is None
    assert "tidak dihitung" in r0["calculation_basis"] and r0["predicted_3d_qty"] >= 0  # estimasi tetap ada
    assert j["summary"]["menu_data_tidak_lengkap"] == 1
    assert j["summary"]["total_unit_restock"] == sum(r["recommended_restock"] or 0 for r in j["recommendations"])


def test_recommend_partial_batch_uses_single_menu_model_with_warning(client, hist, stock):
    body = full_body(hist, stock)
    body["items"] = body["items"][:5]
    j = client.post("/api/v1/recommend", json=body).json()
    assert len(j["recommendations"]) == 5 and j["model_info"]["tier"] == "tier2_single_menu"
    assert any("SEMUA menu" in w for w in j["warnings"])


def test_recommend_skips_short_history_menu_without_failing_others(client, hist, stock):
    body = full_body(hist, stock)
    body["items"][0]["recent_daily_qty"] = [3, 4, 5]
    j = client.post("/api/v1/recommend", json=body).json()
    assert [s["menu_id"] for s in j["skipped_items"]] == ["MNU-001"]
    assert len(j["recommendations"]) == 29 and all(r["menu_id"] != "MNU-001" for r in j["recommendations"])
    assert any("dilewati" in w for w in j["warnings"])


def test_recommend_validation_errors(client, hist, stock):
    ok = full_body(hist, stock)
    assert_error(client.post("/api/v1/recommend", json={**ok, "items": []}), 422, "validation_error")
    assert_error(client.post("/api/v1/recommend", json={**ok, "as_of_date": "31-02-2023"}), 422, "validation_error")
    bad = full_body(hist, stock)
    bad["items"][0]["current_stock"] = -5
    assert_error(client.post("/api/v1/recommend", json=bad), 422, "validation_error")
    bad = full_body(hist, stock)
    bad["items"][0]["current_stock"] = 3.5
    assert_error(client.post("/api/v1/recommend", json=bad), 422, "validation_error")
    bad = full_body(hist, stock)
    bad["items"][1]["menu_id"] = "MNU-001"
    err = assert_error(client.post("/api/v1/recommend", json=bad), 422, "validation_error")
    assert "duplikat" in str(err["details"])
    bad = full_body(hist, stock)
    bad["items"][0]["menu_id"] = "MNU-999"
    err = assert_error(client.post("/api/v1/recommend", json=bad), 422, "unknown_menu_id")
    assert "MNU-999" in err["message"]
    bad = full_body(hist, stock)
    for it in bad["items"]:
        it["recent_daily_qty"] = [1, 2]
    assert_error(client.post("/api/v1/recommend", json=bad), 422, "insufficient_history")
    bad = full_body(hist, stock)
    bad["items"][0]["recent_daily_qty"] = []
    assert_error(client.post("/api/v1/recommend", json=bad), 422, "validation_error")
