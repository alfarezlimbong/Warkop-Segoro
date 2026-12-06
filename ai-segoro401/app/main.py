"""Layanan AI Warkop Segoro 401: prediksi permintaan 3 hari, Smart Stock Advisor, dan Generative AI Business Insight.

Jalankan:  uvicorn app.main:app --host 0.0.0.0 --port 8000     (Swagger UI: /docs, OpenAPI: /openapi.json)
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app import advisor
from app.catalog import Catalog
from app.config import Settings, load_settings
from app.errors import ApiError, error_body, install_error_handlers
from app.features import HORIZON_DAYS, MIN_FALLBACK_HISTORY_DAYS, MIN_HISTORY_DAYS
from app.forecaster import MODEL_LABELS, Forecaster, InsufficientHistory
from app.insight.facts import InsightInputError
from app.insight.llm import GeminiClient, LLMClient
from app.insight.service import InsightService
from app.schemas import (
    DailyForecast,
    InsightRequest,
    InsightResponse,
    ModelInfo,
    PredictionInterval,
    PredictRequest,
    PredictResponse,
    RecentTrend,
    Recommendation,
    RecommendRequest,
    RecommendResponse,
    RecommendSummary,
    SkippedItem,
    horizon_dates_for,
)
from app.security import require_api_key
from app.text import disclaimer_for

log = logging.getLogger("ae.main")

DESCRIPTION = """
Layanan AI untuk aplikasi kasir pintar **Warung Kopi Segoro 401** (Capstone Asah 2026, tim A26-CS253).

* `POST /api/v1/predict` - estimasi permintaan 3 hari untuk satu menu.
* `POST /api/v1/recommend` - **Smart Stock Advisor**: estimasi 3 hari + usulan restok untuk seluruh menu
  (`restok = max(0, ceil(estimasi 3 hari) + stok aman - stok saat ini)`).
* `POST /api/v1/insight` - penjelasan **Generative AI Business Insight** berbahasa Indonesia (dengan validasi angka dan fallback).

**Data simulasi.** Semua angka berasal dari data simulasi (bukan transaksi riil) dan hanya untuk demonstrasi MVP.

**Autentikasi.** Bila server diset `SERVICE_API_KEY`, kirim header `X-API-Key` (hanya dari backend FS, jangan dari browser).

**Kesalahan** selalu berbentuk `{"status": "error", "error": {"code", "message", "details"}}`.
"""

ERR_RESPONSES: dict[int | str, dict[str, Any]] = {
    401: {"description": "API key tidak valid (jika autentikasi aktif)"},
    422: {"description": "Input tidak valid (tanggal salah format, kuantitas negatif, riwayat kosong/terlalu pendek, menu tidak terdaftar, dll.)"},
}


def _llm_from_settings(s: Settings) -> LLMClient | None:
    if s.llm_provider == "gemini" and s.gemini_api_key:
        return GeminiClient(s.gemini_api_key, s.gemini_model)
    if s.llm_provider == "gemini":
        log.warning("GEMINI_API_KEY belum diset: /insight memakai narasi fallback deterministik.")
    return None


def create_app(
    settings: Settings | None = None,
    llm_client: LLMClient | None = None,
    forecaster: Forecaster | None = None,
    catalog: Catalog | None = None,
) -> FastAPI:
    settings = settings or load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        cat = catalog or Catalog.from_csv(settings.master_menu_path)
        app.state.catalog = cat
        app.state.forecaster = forecaster or Forecaster(settings.model_path, cat)
        app.state.insight = InsightService(settings, llm_client if llm_client is not None else _llm_from_settings(settings))
        if not settings.service_api_key:
            log.warning("SERVICE_API_KEY kosong: autentikasi layanan NONAKTIF (hanya untuk pengembangan lokal).")
        log.info("Model %s siap; %d menu; LLM=%s", app.state.forecaster.version, len(cat), app.state.insight.status()["provider"])
        yield

    app = FastAPI(
        title="Warkop Segoro 401 - Layanan AI",
        description=DESCRIPTION,
        version="1.0.0",
        lifespan=lifespan,
        openapi_tags=[
            {"name": "prediksi", "description": "Prediksi permintaan & Smart Stock Advisor"},
            {"name": "insight", "description": "Generative AI Business Insight"},
            {"name": "sistem", "description": "Kesehatan layanan & metadata"},
        ],
    )
    app.state.settings = settings
    install_error_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-API-Key"],
        allow_credentials=False,
    )

    # ------------------------------------------------------------------ sistem
    @app.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {"service": "warkop-segoro401-ai", "docs": "/docs", "health": "/health", "openapi": "/openapi.json"}

    @app.get("/health", tags=["sistem"], summary="Cek kesehatan layanan")
    def health(request: Request) -> dict[str, Any]:
        f: Forecaster = request.app.state.forecaster
        return {
            "status": "ok",
            "model_loaded": True,
            "model_version": f.version,
            "data_label": "simulasi",
            "llm": request.app.state.insight.status(),
            "auth_required": bool(request.app.state.settings.service_api_key),
        }

    api = APIRouter(prefix="/api/v1", dependencies=[Depends(require_api_key)], responses=ERR_RESPONSES)

    @api.get("/model-info", tags=["sistem"], summary="Metadata & metrik evaluasi model")
    def model_info(request: Request) -> dict[str, Any]:
        return request.app.state.forecaster.info()

    @api.get("/catalog", tags=["sistem"], summary="Daftar menu & stok aman (master menu DS)")
    def get_catalog(request: Request) -> dict[str, Any]:
        cat: Catalog = request.app.state.catalog
        return {
            "status": "success",
            "data_label": "simulasi",
            "total_menu": len(cat),
            "menus": [
                {"menu_id": m.menu_id, "menu_name": m.menu_name, "category": m.category, "unit": m.unit, "unit_price": m.unit_price, "safety_stock": m.safety_stock}
                for m in cat.items
            ],
        }

    # ------------------------------------------------------------------ prediksi
    @api.post("/predict", response_model=PredictResponse, tags=["prediksi"], summary="Estimasi permintaan 3 hari untuk satu menu")
    def predict(req: PredictRequest, request: Request) -> PredictResponse:
        cat: Catalog = request.app.state.catalog
        fc: Forecaster = request.app.state.forecaster
        menu = cat.get(req.menu_id)
        if menu is None:
            raise ApiError(422, "unknown_menu_id", f"menu_id '{req.menu_id}' tidak terdaftar di master menu Warkop Segoro 401.")
        try:
            f = fc.predict_one(req.menu_id, req.as_of_date, req.recent_daily_qty)
        except InsufficientHistory as exc:
            raise ApiError(422, "insufficient_history", str(exc)) from exc
        hd = horizon_dates_for(req.as_of_date, HORIZON_DAYS)
        return PredictResponse(
            menu_id=menu.menu_id,
            menu_name=menu.menu_name,
            unit=menu.unit,
            as_of_date=req.as_of_date,
            horizon_days=HORIZON_DAYS,
            horizon_dates=hd,
            predicted_3d_qty=f.predicted_3d,
            prediction_interval=_interval(f),
            daily_forecast=[DailyForecast(date=d, predicted_qty=q) for d, q in zip(hd, f.daily)],
            model_used=f.model_used,
            input_quality=f.input_quality,  # type: ignore[arg-type]
            recent_trend=RecentTrend(recent_7d_avg=f.recent_7d_avg, prev_7d_avg=f.prev_7d_avg, trend_pct=f.trend_pct),
            warnings=f.warnings,
            data_label=req.data_label,
            disclaimer=disclaimer_for(req.data_label),
        )

    @api.post("/recommend", response_model=RecommendResponse, tags=["prediksi"], summary="Smart Stock Advisor: usulan restok semua menu")
    def recommend(req: RecommendRequest, request: Request) -> RecommendResponse:
        cat: Catalog = request.app.state.catalog
        fc: Forecaster = request.app.state.forecaster

        unknown = [it.menu_id for it in req.items if cat.get(it.menu_id) is None]
        if unknown:
            raise ApiError(
                422, "unknown_menu_id", f"menu_id tidak terdaftar di master menu: {', '.join(unknown)}",
                [{"field": "items", "message": f"menu_id tidak dikenal: {u}"} for u in unknown],
            )

        skipped: list[SkippedItem] = []
        series: dict[str, list[float]] = {}
        for it in req.items:
            if len(it.recent_daily_qty) < MIN_FALLBACK_HISTORY_DAYS:
                skipped.append(
                    SkippedItem(
                        menu_id=it.menu_id,
                        reason=f"Riwayat hanya {len(it.recent_daily_qty)} hari; minimal {MIN_FALLBACK_HISTORY_DAYS} hari. Tidak ada estimasi untuk menu ini.",
                    )
                )
            else:
                series[it.menu_id] = it.recent_daily_qty
        if not series:
            raise ApiError(
                422, "insufficient_history", f"Tidak ada menu dengan riwayat >= {MIN_FALLBACK_HISTORY_DAYS} hari; tidak ada yang dapat diprediksi.",
                [{"field": f"items[{s.menu_id}]", "message": s.reason} for s in skipped],
            )

        forecasts, batch_warnings = fc.predict_batch(req.as_of_date, series)
        hd = horizon_dates_for(req.as_of_date, HORIZON_DAYS)
        by_id = {it.menu_id: it for it in req.items}

        recs: list[Recommendation] = []
        for menu in cat.items:  # urutan katalog (MNU-001..)
            it = by_id.get(menu.menu_id)
            f = forecasts.get(menu.menu_id)
            if it is None or f is None:
                continue
            safety = it.safety_stock if it.safety_stock is not None else menu.safety_stock
            cur = it.current_stock
            restock = None if cur is None else advisor.restock_qty(f.predicted_3d, safety, cur)
            warnings = list(f.warnings)
            if cur is None:
                warnings.append("current_stock tidak dikirim: usulan restok tidak dihitung.")
            recs.append(
                Recommendation(
                    menu_id=menu.menu_id,
                    menu_name=menu.menu_name,
                    category=menu.category,
                    unit=menu.unit,
                    unit_price=menu.unit_price,
                    current_stock=cur,
                    safety_stock=safety,
                    predicted_3d_qty=f.predicted_3d,
                    prediction_interval=_interval(f),
                    daily_forecast=[DailyForecast(date=d, predicted_qty=q) for d, q in zip(hd, f.daily)],
                    recommended_restock=restock,
                    risk_status="DATA_TIDAK_LENGKAP" if cur is None else advisor.classify_risk(cur, f.predicted_3d, safety),  # type: ignore[arg-type]
                    below_forecast_demand=None if cur is None else cur < f.predicted_3d,
                    calculation_basis=advisor.calculation_basis(f.predicted_3d, safety, cur, restock, menu.unit),
                    model_used=f.model_used,
                    input_quality=f.input_quality,  # type: ignore[arg-type]
                    recent_trend=RecentTrend(recent_7d_avg=f.recent_7d_avg, prev_7d_avg=f.prev_7d_avg, trend_pct=f.trend_pct),
                    warnings=warnings,
                    data_label=req.data_label,
                )
            )

        if skipped:
            batch_warnings.append(f"{len(skipped)} menu dilewati karena riwayat < {MIN_FALLBACK_HISTORY_DAYS} hari (lihat skipped_items).")
        counts = lambda s: sum(1 for r in recs if r.risk_status == s)  # noqa: E731
        used = sorted({r.model_used for r in recs})
        tier = "tier1_all_menus" if all(r.input_quality == "lengkap" for r in recs) else "tier2_single_menu"
        ev = fc.info()["evaluation"]["tier1" if tier == "tier1_all_menus" else "tier2"]
        return RecommendResponse(
            source_mode="ml_model",
            data_label=req.data_label,
            as_of_date=req.as_of_date,
            horizon_days=HORIZON_DAYS,
            horizon_dates=hd,
            model_info=ModelInfo(
                name=" + ".join(MODEL_LABELS.get(u, u) for u in used),
                version=fc.version,
                tier=tier,
                note=(
                    f"Evaluasi uji kronologis (data simulasi): MAE {ev['mae']:.2f} dan RMSE {ev['rmse']:.2f} unit per menu per {HORIZON_DAYS} hari. "
                    "Estimasi mengandung ketidakpastian; lihat prediction_interval."
                ),
            ),
            summary=RecommendSummary(
                total_menu=len(recs),
                menu_kritis=counts("KRITIS"),
                menu_waspada=counts("WASPADA"),
                menu_aman=counts("AMAN"),
                menu_data_tidak_lengkap=counts("DATA_TIDAK_LENGKAP"),
                total_unit_restock=sum(r.recommended_restock or 0 for r in recs),
            ),
            disclaimer=disclaimer_for(req.data_label),
            warnings=batch_warnings,
            skipped_items=skipped,
            recommendations=recs,
        )

    # ------------------------------------------------------------------ insight
    @api.post(
        "/insight",
        response_model=InsightResponse,
        tags=["insight"],
        summary="Generative AI Business Insight (dengan validasi angka & fallback)",
        description=(
            "Menerima salinan respons `/recommend` (+ `kpi_summary` historis opsional) dan mengembalikan penjelasan Bahasa Indonesia. "
            "Angka restok/estimasi TIDAK diubah: dihitung ulang dan dicocokkan; setiap angka pada narasi LLM diverifikasi terhadap data. "
            "Bila layanan generatif gagal/timeout/kuota habis/angka menyimpang, hasil otomatis memakai narasi deterministik "
            "(`mode = deterministic_fallback`, alasan di `fallback_reason`). Endpoint ini tetap HTTP 200 pada kegagalan layanan generatif."
        ),
    )
    async def insight(req: InsightRequest, request: Request) -> dict[str, Any]:
        svc: InsightService = request.app.state.insight
        try:
            return await svc.generate(req.recommendation, req.kpi_summary)
        except InsightInputError as exc:
            raise ApiError(422, "invalid_insight_input", str(exc)) from exc

    app.include_router(api)
    return app


def _interval(f) -> PredictionInterval | None:
    if f.interval is None:
        return None
    return PredictionInterval(low=f.interval[0], high=f.interval[1], coverage=0.8)


app = create_app()
