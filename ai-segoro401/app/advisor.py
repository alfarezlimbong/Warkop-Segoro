"""Smart Stock Advisor: aturan restok dan klasifikasi risiko (deterministik, bukan LLM).

Rumus (PDF Project Plan + kontrak DS):
    recommended_restock = max(0, ceil(predicted_3d_qty) + safety_stock - current_stock)

`predicted_3d_qty` yang dipakai adalah nilai yang DITAMPILKAN (dibulatkan 1 desimal), supaya setiap angka
pada `calculation_basis` dapat ditelusuri dan dihitung ulang oleh pengguna.

Klasifikasi risiko mengikuti `klasifikasi_risiko` pada integration_kit/generate_mock_ae.py milik DS agar
konsisten dengan mock yang dipakai FS dan dengan contracts/ae_edge_cases.json (RST-01..04):
    KRITIS  : stok <= safety_stock  ATAU  stok < prediksi 3 hari
    WASPADA : stok < ceil(prediksi 3 hari) + safety_stock
    AMAN    : selain itu
Catatan: RST-04 (prediksi 0, stok = safety_stock) -> restok 0 namun status KRITIS, sesuai aturan `<=` di atas.
"""

from __future__ import annotations

import math
from typing import Optional


def ceil_pred(predicted_3d: float) -> int:
    return int(math.ceil(round(predicted_3d, 1)))


def restock_qty(predicted_3d: float, safety_stock: int, current_stock: int) -> int:
    return int(max(0, ceil_pred(predicted_3d) + safety_stock - current_stock))


def classify_risk(current_stock: int, predicted_3d: float, safety_stock: int) -> str:
    if current_stock <= safety_stock or current_stock < predicted_3d:
        return "KRITIS"
    if current_stock < ceil_pred(predicted_3d) + safety_stock:
        return "WASPADA"
    return "AMAN"


def calculation_basis(
    predicted_3d: float, safety_stock: int, current_stock: Optional[int], restock: Optional[int], unit: str
) -> str:
    if current_stock is None or restock is None:
        return (
            f"Stok saat ini tidak dikirim, jumlah restok tidak dihitung. "
            f"Estimasi kebutuhan 3 hari: {predicted_3d} {unit}; stok aman: {safety_stock} {unit}."
        )
    return f"max(0, ceil({predicted_3d}) + {safety_stock} - {current_stock}) = {restock} {unit}"
