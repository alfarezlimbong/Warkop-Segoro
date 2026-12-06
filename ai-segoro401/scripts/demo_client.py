"""Klien contoh: alur backend FS -> layanan AE (rekomendasi restok lalu penjelasan AI).

    python scripts/demo_client.py --url http://127.0.0.1:8000 [--api-key RAHASIA] [--as-of 2023-06-30]

Data simulasi DS dipakai untuk menyusun riwayat 14 hari per menu (di aplikasi nyata, FS menyusunnya dari tabel
transaksi: SUM(quantity) GROUP BY order_date, menu_id; hari tanpa penjualan = 0) dan stok contoh dari mock DS.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import httpx
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent


def build_payload(as_of: str, days: int = 14) -> dict:
    df = pd.read_csv(ROOT / "data" / "simulasi_agregasi_harian_ae_warkop_segoro401.csv", parse_dates=["date"])
    df = df[df["date"] <= pd.Timestamp(as_of)].sort_values(["menu_id", "date"])
    stock = {r["menu_id"]: r["current_stock"] for r in json.loads((ROOT / "reference_ds" / "mock_ae_response.json").read_text(encoding="utf-8"))["recommendations"]}
    items = [
        {"menu_id": m, "recent_daily_qty": g["daily_qty"].tail(days).astype(int).tolist(), "current_stock": int(stock[m])}
        for m, g in df.groupby("menu_id")
    ]
    return {"as_of_date": as_of, "items": items, "data_label": "simulasi"}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=os.environ.get("AE_URL", "http://127.0.0.1:8000"))
    ap.add_argument("--api-key", default=os.environ.get("AE_API_KEY", ""))
    ap.add_argument("--as-of", default="2023-06-30")
    args = ap.parse_args()
    headers = {"X-API-Key": args.api_key} if args.api_key else {}
    kpi = json.loads((ROOT / "reference_ds" / "ringkasan_insight_visualisasi_warkop_segoro401.json").read_text(encoding="utf-8"))

    with httpx.Client(base_url=args.url, headers=headers, timeout=30) as c:
        print("GET /health ->", c.get("/health").json())
        r = c.post("/api/v1/recommend", json=build_payload(args.as_of))
        print("POST /api/v1/recommend ->", r.status_code)
        if r.status_code != 200:
            print(r.text)
            return 1
        rec = r.json()
        print("  model :", rec["model_info"]["name"])
        print("  summary:", rec["summary"])
        for x in rec["recommendations"][:3]:
            print(f"  {x['menu_id']} {x['menu_name']:<22} est3h={x['predicted_3d_qty']:>5} stok={x['current_stock']:>3} restok={x['recommended_restock']:>3} {x['risk_status']}  | {x['calculation_basis']}")
        r2 = c.post("/api/v1/insight", json={"recommendation": rec, "kpi_summary": kpi})
        print("POST /api/v1/insight ->", r2.status_code)
        j = r2.json()
        print("  mode:", j.get("mode"), "| fallback_reason:", j.get("fallback_reason"), "| validasi angka lolos:", j.get("validation", {}).get("passed"), "| latency_ms:", j.get("latency_ms"))
        print("-" * 78)
        print(j.get("insight_text", r2.text))
    return 0


if __name__ == "__main__":
    sys.exit(main())
