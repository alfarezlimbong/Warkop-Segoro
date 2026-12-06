"""Bangun FAKTA terverifikasi dari hasil /recommend (+ KPI historis opsional) untuk narasi insight.

Semua angka yang boleh disebut narasi berasal dari sini. Angka restok DIHITUNG ULANG dengan rumus advisor
dan dibandingkan dengan yang diterima; bila tidak konsisten, permintaan ditolak (angka tidak boleh dipalsukan
oleh pemanggil maupun diubah oleh LLM).
"""

from __future__ import annotations

import json
import re
from datetime import date
from typing import Any

from app.advisor import classify_risk, restock_qty
from app.insight.validator import collect_allowed

TOP_N = 5
TREND_WINDOW_DAYS = 7
MAX_KPI_JSON_CHARS = 8000
_CTRL_RE = re.compile(r"[\x00-\x1f\x7f]+")


class InsightInputError(ValueError):
    """Masukan /insight tidak valid atau tidak konsisten (-> HTTP 422)."""


def _clean_str(s: Any, limit: int = 80) -> str:
    return _CTRL_RE.sub(" ", str(s)).strip()[:limit]


def _augment_kpi(obj: Any) -> Any:
    """Tambahkan padanan '..._dalam_juta' untuk angka >= 1 juta agar narasi boleh menulis 'Rp427,8 juta'."""
    if isinstance(obj, dict):
        out: dict[str, Any] = {}
        for k, v in obj.items():
            key = _clean_str(k, 60)
            out[key] = _augment_kpi(v)
            if isinstance(v, (int, float)) and not isinstance(v, bool) and abs(v) >= 1_000_000:
                out[f"{key}_dalam_juta"] = round(v / 1_000_000, 1)
        return out
    if isinstance(obj, list):
        return [_augment_kpi(v) for v in obj[:20]]
    if isinstance(obj, str):
        return _clean_str(obj, 120)
    return obj


def build_facts(recommendation: dict[str, Any], kpi_summary: dict[str, Any] | None) -> dict[str, Any]:
    recs = recommendation.get("recommendations")
    if not isinstance(recs, list) or not recs:
        raise InsightInputError("'recommendation.recommendations' harus berupa array tidak kosong (salinan respons /recommend)")

    items: list[dict[str, Any]] = []
    for i, r in enumerate(recs):
        try:
            pred = float(r["predicted_3d_qty"])
            safety = int(r["safety_stock"])
            cur = r.get("current_stock")
            cur = None if cur is None else int(cur)
            item = {
                "menu_id": _clean_str(r["menu_id"], 32),
                "nama_menu": _clean_str(r["menu_name"]),
                "kategori": _clean_str(r.get("category", "")),
                "satuan": _clean_str(r.get("unit", "unit"), 20),
                "estimasi_kebutuhan_3_hari": pred,
                "stok_aman": safety,
                "stok_saat_ini": cur,
                "restok_disarankan": r.get("recommended_restock"),
                "status_risiko": r.get("risk_status"),
                "tren": r.get("recent_trend") or {},
                "interval": r.get("prediction_interval"),
            }
        except (KeyError, TypeError, ValueError) as exc:
            raise InsightInputError(f"recommendations[{i}] tidak lengkap/tidak valid: {exc}") from exc

        if cur is not None:
            expected = restock_qty(pred, safety, cur)
            if item["restok_disarankan"] != expected:
                raise InsightInputError(
                    f"recommendations[{i}] ({item['menu_id']}): recommended_restock={item['restok_disarankan']} "
                    f"tidak sesuai rumus (seharusnya {expected})."
                )
            if item["status_risiko"] != classify_risk(cur, pred, safety):
                raise InsightInputError(f"recommendations[{i}] ({item['menu_id']}): risk_status tidak sesuai aturan.")
        items.append(item)

    with_restock = [x for x in items if isinstance(x["restok_disarankan"], int) and x["restok_disarankan"] > 0]
    with_restock.sort(key=lambda x: (-x["restok_disarankan"], x["menu_id"]))
    count = lambda s: sum(1 for x in items if x["status_risiko"] == s)  # noqa: E731

    prioritas = []
    for x in with_restock[:TOP_N]:
        iv = x["interval"] if isinstance(x["interval"], dict) else None
        prioritas.append(
            {
                "menu_id": x["menu_id"],
                "nama_menu": x["nama_menu"],
                "kategori": x["kategori"],
                "satuan": x["satuan"],
                "restok_disarankan": x["restok_disarankan"],
                "estimasi_kebutuhan_3_hari": x["estimasi_kebutuhan_3_hari"],
                "kisaran_kebutuhan_3_hari": (
                    {"bawah": iv.get("low"), "atas": iv.get("high")} if iv and iv.get("low") is not None else None
                ),
                "stok_saat_ini": x["stok_saat_ini"],
                "stok_aman": x["stok_aman"],
                "status_risiko": x["status_risiko"],
                "tren_7_hari_persen": x["tren"].get("trend_pct"),
            }
        )

    with_trend = [x for x in items if isinstance(x["tren"].get("trend_pct"), (int, float))]
    naik = sorted([x for x in with_trend if x["tren"]["trend_pct"] > 0], key=lambda x: -x["tren"]["trend_pct"])[:3]
    turun = sorted([x for x in with_trend if x["tren"]["trend_pct"] < 0], key=lambda x: x["tren"]["trend_pct"])[:3]
    fmt_trend = lambda x: {"nama_menu": x["nama_menu"], "tren_7_hari_persen": x["tren"]["trend_pct"]}  # noqa: E731

    as_of = _clean_str(recommendation.get("as_of_date", ""), 10)
    hd = [_clean_str(d, 10) for d in (recommendation.get("horizon_dates") or [])]
    mi = recommendation.get("model_info") or {}
    facts: dict[str, Any] = {
        "label_data": _clean_str(recommendation.get("data_label", "simulasi"), 12),
        "tanggal_acuan": as_of,
        "horizon": {
            "jumlah_hari": int(recommendation.get("horizon_days", 3) or 3),
            "tanggal_mulai": hd[0] if hd else None,
            "tanggal_selesai": hd[-1] if hd else None,
        },
        "jendela_tren_hari": TREND_WINDOW_DAYS,
        "ringkasan_stok": {
            "total_menu": len(items),
            "menu_kritis": count("KRITIS"),
            "menu_waspada": count("WASPADA"),
            "menu_aman": count("AMAN"),
            "menu_data_tidak_lengkap": count("DATA_TIDAK_LENGKAP"),
            "menu_perlu_restok": len(with_restock),
            "total_unit_restok": int(sum(x["restok_disarankan"] for x in with_restock)),
        },
        "jumlah_menu_prioritas": len(prioritas),
        "prioritas_restok": prioritas,
        "tren_menu": {"naik": [fmt_trend(x) for x in naik], "turun": [fmt_trend(x) for x in turun]},
        "model": {"nama_model": _clean_str(mi.get("name", ""), 80), "tier": _clean_str(mi.get("tier", ""), 40)},
        "penjualan_historis": None,
    }
    if kpi_summary:
        if len(json.dumps(kpi_summary, ensure_ascii=False, default=str)) > MAX_KPI_JSON_CHARS:
            raise InsightInputError(f"kpi_summary terlalu besar (> {MAX_KPI_JSON_CHARS} karakter)")
        facts["penjualan_historis"] = _augment_kpi(kpi_summary)
    return facts


# Nilai pada kunci ini berasal dari input luar / label: tidak boleh menyumbang "angka yang diizinkan".
_FREE_TEXT_KEYS = frozenset({"nama_menu", "kategori", "satuan", "nama_model", "tier"})


def allowed_numbers(facts: dict[str, Any]) -> set[float]:
    # Ketat: hanya angka yang benar-benar ada di fakta (horizon 3 hari, jendela tren 7 hari, hitungan menu, dst.).
    return collect_allowed(facts, skip_keys=_FREE_TEXT_KEYS)


def mask_terms(facts: dict[str, Any]) -> list[str]:
    """Nama menu/kategori yang boleh muncul apa adanya di narasi (digit di dalamnya bukan klaim angka)."""
    names: set[str] = set()

    def rec(o: Any) -> None:
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("nama_menu", "kategori") and isinstance(v, str):
                    names.add(v)
                else:
                    rec(v)
        elif isinstance(o, list):
            for v in o:
                rec(v)

    rec(facts)
    return sorted(names)


def allowed_menu_ids(facts: dict[str, Any]) -> list[str]:
    return [p["menu_id"] for p in facts["prioritas_restok"]]


def facts_json(facts: dict[str, Any]) -> str:
    return json.dumps(facts, ensure_ascii=False, sort_keys=True, default=str)


def as_date_str(d: date | str) -> str:
    return d.isoformat() if isinstance(d, date) else str(d)
