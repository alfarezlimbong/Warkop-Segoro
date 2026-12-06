import json
import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

FIXTURES = Path(__file__).resolve().parent / "fixtures"


@pytest.fixture(scope="session")
def daily_df() -> pd.DataFrame:
    df = pd.read_csv(ROOT / "data" / "simulasi_agregasi_harian_ae_warkop_segoro401.csv", parse_dates=["date"])
    return df.sort_values(["menu_id", "date"]).reset_index(drop=True)


@pytest.fixture(scope="session")
def catalog():
    from app.catalog import Catalog

    return Catalog.from_csv(ROOT / "data" / "simulasi_master_menu_warkop_segoro401.csv")


@pytest.fixture(scope="session")
def forecaster(catalog):
    from app.forecaster import Forecaster

    return Forecaster(ROOT / "models" / "demand_model.joblib", catalog)


@pytest.fixture(scope="session")
def edge_cases() -> dict:
    return json.loads((FIXTURES / "ae_edge_cases.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def mock_response() -> dict:
    return json.loads((FIXTURES / "mock_ae_response.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def kpi_summary() -> dict:
    return json.loads((FIXTURES / "ringkasan_insight_visualisasi_warkop_segoro401.json").read_text(encoding="utf-8"))


def history_until(df: pd.DataFrame, as_of: str, n: int = 14) -> dict[str, list[float]]:
    """Riwayat n hari terakhir (s.d. as_of, inklusif) per menu dalam format yang dikirim FS."""
    d = df[df["date"] <= pd.Timestamp(as_of)]
    return {m: g.sort_values("date")["daily_qty"].tail(n).astype(float).tolist() for m, g in d.groupby("menu_id")}
