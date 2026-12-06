"""Skema request/response (Pydantic). Respons /recommend adalah SUPERSET dari contracts/mock_ae_response.json
milik DS, sehingga UI FS yang dirakit dari mock tetap kompatibel; field tambahan bersifat aditif."""

import math
import re
from datetime import date, timedelta
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

DataLabel = Literal["simulasi", "riil"]
RiskStatus = Literal["KRITIS", "WASPADA", "AMAN", "DATA_TIDAK_LENGKAP"]
# Kelengkapan INPUT (bukan jaminan akurasi): lengkap = riwayat semua menu >= 14 hari; sebagian = hanya satu menu >= 14 hari; riwayat_pendek = 7-13 hari
InputQuality = Literal["lengkap", "sebagian", "riwayat_pendek"]

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAX_HISTORY_INPUT = 400
MAX_QTY = 100_000


def parse_iso_date(v: Any) -> date:
    """Terima HANYA string YYYY-MM-DD yang valid ('31-02-2023' dan '2023-02-31' ditolak)."""
    if isinstance(v, date) and not hasattr(v, "hour"):
        return v
    if not isinstance(v, str) or not _DATE_RE.match(v.strip()):
        raise ValueError("Format tanggal harus YYYY-MM-DD (contoh: 2023-06-30)")
    try:
        return date.fromisoformat(v.strip())
    except ValueError as exc:
        raise ValueError(f"Tanggal tidak valid: {v!r}") from exc


def _check_history(v: list[float]) -> list[float]:
    if len(v) == 0:
        raise ValueError("recent_daily_qty tidak boleh kosong")
    if len(v) > MAX_HISTORY_INPUT:
        raise ValueError(f"recent_daily_qty maksimal {MAX_HISTORY_INPUT} hari")
    for i, x in enumerate(v):
        if isinstance(x, bool) or not isinstance(x, (int, float)):
            raise ValueError(f"recent_daily_qty[{i}] harus berupa angka")
        if not math.isfinite(x):
            raise ValueError(f"recent_daily_qty[{i}] tidak boleh NaN/Infinity")
        if x < 0:
            raise ValueError(f"recent_daily_qty[{i}] = {x}: kuantitas tidak boleh negatif")
        if x > MAX_QTY:
            raise ValueError(f"recent_daily_qty[{i}] = {x}: melebihi batas wajar ({MAX_QTY})")
    return v


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# ------------------------------------------------------------------------------------------ requests
class PredictRequest(_StrictModel):
    """Prediksi permintaan 3 hari untuk SATU menu. Elemen terakhir `recent_daily_qty` = penjualan pada `as_of_date`."""

    menu_id: str = Field(min_length=1, max_length=32, examples=["MNU-001"])
    as_of_date: date = Field(description="Hari terakhir yang sudah lengkap (YYYY-MM-DD)", examples=["2023-06-30"])
    recent_daily_qty: list[float] = Field(
        description="Penjualan harian (unit) berurutan dari terlama ke terbaru; hari tanpa penjualan = 0. Minimal 14 hari untuk model penuh; 7-13 hari memakai rata-rata sederhana.",
        examples=[[12, 15, 9, 14, 13, 16, 18, 11, 12, 14, 15, 13, 17, 16]],
    )
    data_label: DataLabel = "simulasi"

    @field_validator("as_of_date", mode="before")
    @classmethod
    def _v_date(cls, v: Any) -> date:
        return parse_iso_date(v)

    @field_validator("recent_daily_qty", mode="before")
    @classmethod
    def _v_hist(cls, v: Any) -> list[float]:
        if not isinstance(v, list):
            raise ValueError("recent_daily_qty harus berupa array angka")
        return _check_history(v)


class RecommendItem(_StrictModel):
    menu_id: str = Field(min_length=1, max_length=32)
    recent_daily_qty: list[float]
    current_stock: Optional[int] = Field(
        default=None, ge=0, le=MAX_QTY, description="Stok saat ini (unit, bilangan bulat >= 0). Bila kosong, restok TIDAK dihitung (status DATA_TIDAK_LENGKAP)."
    )
    safety_stock: Optional[int] = Field(
        default=None, ge=0, le=MAX_QTY, description="Override stok aman; bila kosong dipakai nilai dari master menu."
    )

    @field_validator("recent_daily_qty", mode="before")
    @classmethod
    def _v_hist(cls, v: Any) -> list[float]:
        if not isinstance(v, list):
            raise ValueError("recent_daily_qty harus berupa array angka")
        return _check_history(v)


class RecommendRequest(_StrictModel):
    as_of_date: date
    items: list[RecommendItem] = Field(min_length=1, max_length=200)
    data_label: DataLabel = "simulasi"

    @field_validator("as_of_date", mode="before")
    @classmethod
    def _v_date(cls, v: Any) -> date:
        return parse_iso_date(v)

    @field_validator("items")
    @classmethod
    def _v_unique(cls, v: list[RecommendItem]) -> list[RecommendItem]:
        seen: set[str] = set()
        for it in v:
            if it.menu_id in seen:
                raise ValueError(f"menu_id duplikat: {it.menu_id}")
            seen.add(it.menu_id)
        return v


class InsightRequest(_StrictModel):
    """`recommendation` = salinan respons /recommend. `kpi_summary` opsional (ringkasan penjualan historis dari FS/DS)."""

    recommendation: dict[str, Any]
    kpi_summary: Optional[dict[str, Any]] = None


# ------------------------------------------------------------------------------------------ responses
class DailyForecast(BaseModel):
    date: date
    predicted_qty: float


class PredictionInterval(BaseModel):
    low: float
    high: float
    coverage: float = Field(description="Cakupan nominal interval (mis. 0.8 = 80%)")


class RecentTrend(BaseModel):
    recent_7d_avg: float
    prev_7d_avg: Optional[float] = None
    trend_pct: Optional[float] = Field(default=None, description="Perubahan rata-rata 7 hari terakhir vs 7 hari sebelumnya (%)")


class PredictResponse(BaseModel):
    status: Literal["success"] = "success"
    menu_id: str
    menu_name: str
    unit: str
    as_of_date: date
    horizon_days: int
    horizon_dates: list[date]
    predicted_3d_qty: float
    prediction_interval: Optional[PredictionInterval] = None
    daily_forecast: list[DailyForecast]
    daily_forecast_method: str = "equal_split_of_3d_total"
    model_used: str
    input_quality: InputQuality
    recent_trend: RecentTrend
    warnings: list[str] = []
    data_label: DataLabel
    disclaimer: str


class Recommendation(BaseModel):
    menu_id: str
    menu_name: str
    category: str
    unit: str
    unit_price: int
    current_stock: Optional[int]
    safety_stock: int
    predicted_3d_qty: float
    prediction_interval: Optional[PredictionInterval] = None
    daily_forecast: list[DailyForecast]
    recommended_restock: Optional[int] = Field(description="null bila current_stock tidak dikirim (tidak ada angka karangan)")
    risk_status: RiskStatus
    below_forecast_demand: Optional[bool] = Field(
        default=None, description="Indikator side-quest: stok saat ini < estimasi kebutuhan 3 hari"
    )
    calculation_basis: str
    model_used: str
    input_quality: InputQuality
    recent_trend: RecentTrend
    warnings: list[str] = []
    data_label: DataLabel


class RecommendSummary(BaseModel):
    total_menu: int
    menu_kritis: int
    menu_waspada: int
    menu_aman: int
    menu_data_tidak_lengkap: int
    total_unit_restock: int


class ModelInfo(BaseModel):
    name: str
    version: str
    tier: str
    note: str


class SkippedItem(BaseModel):
    menu_id: str
    reason: str


class RecommendResponse(BaseModel):
    status: Literal["success"] = "success"
    source_mode: str = "ml_model"
    data_label: DataLabel
    as_of_date: date
    horizon_days: int
    horizon_dates: list[date]
    model_info: ModelInfo
    summary: RecommendSummary
    disclaimer: str
    warnings: list[str] = []
    skipped_items: list[SkippedItem] = Field(
        default=[], description="Menu yang tidak diprediksi (mis. riwayat < 7 hari). Tidak ada angka karangan untuk menu ini."
    )
    recommendations: list[Recommendation]


class InsightResponse(BaseModel):
    status: Literal["success"] = "success"
    mode: Literal["genai", "deterministic_fallback"]
    fallback_reason: Optional[str] = None
    data_label: str
    insight_text: str
    insight: dict[str, Any]
    metrics_verified: dict[str, Any]
    validation: dict[str, Any]
    model: Optional[str] = None
    latency_ms: int
    cached: bool = False


def horizon_dates_for(as_of: date, days: int = 3) -> list[date]:
    return [as_of + timedelta(days=i) for i in range(1, days + 1)]
