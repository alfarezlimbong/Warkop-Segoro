"""Narasi deterministik (tanpa LLM): cadangan saat API generatif gagal/timeout/kuota habis/menyimpang.

Menjamin konsistensi 100% angka dengan hasil hitung model. Strukturnya sama dengan keluaran LLM sehingga
dirender oleh fungsi yang sama. Logika narasi mengadaptasi integration_kit/fallback_insight.py (DS).
"""

from __future__ import annotations

from typing import Any

from app.text import fmt_int, fmt_num, fmt_rupiah


def _kpi_sentence(kpi: dict[str, Any] | None) -> str:
    if not kpi:
        return ""
    k = kpi.get("kpi_utama", kpi)
    parts = []
    omzet = k.get("total_omzet_idr", k.get("total_omzet"))
    rata = k.get("rata_omzet_harian_idr", k.get("rata_omzet_harian"))
    porsi = k.get("total_porsi_terjual", k.get("total_porsi"))
    if isinstance(omzet, (int, float)):
        parts.append(f"total omzet {fmt_rupiah(omzet)}")
    if isinstance(rata, (int, float)):
        parts.append(f"rata-rata {fmt_rupiah(rata)} per hari")
    if isinstance(porsi, (int, float)):
        parts.append(f"{fmt_int(porsi)} porsi/gelas terjual")
    return ("Riwayat penjualan: " + ", ".join(parts) + ". ") if parts else ""


def _reason(p: dict[str, Any]) -> str:
    cur, safe, est = p["stok_saat_ini"], p["stok_aman"], p["estimasi_kebutuhan_3_hari"]
    if cur is None:
        return "Stok saat ini belum dikirim."
    if cur < est:
        base = f"Stok {fmt_num(cur)} lebih rendah dari estimasi kebutuhan 3 hari ({fmt_num(est)})"
    elif cur <= safe:
        base = f"Stok {fmt_num(cur)} sudah di bawah atau sama dengan stok aman ({fmt_num(safe)})"
    else:
        base = f"Stok {fmt_num(cur)} belum mencukupi estimasi kebutuhan 3 hari ditambah stok aman"
    t = p.get("tren_7_hari_persen")
    if isinstance(t, (int, float)) and t != 0:
        base += f"; penjualan 7 hari terakhir {'naik' if t > 0 else 'turun'} {fmt_num(abs(t))}% dibanding 7 hari sebelumnya"
    return base + "."


def generate_fallback(facts: dict[str, Any]) -> dict[str, Any]:
    s = facts["ringkasan_stok"]
    h = facts["horizon"]
    ringkasan = (
        _kpi_sentence(facts.get("penjualan_historis"))
        + f"Untuk {h['jumlah_hari']} hari ke depan (s.d. {h['tanggal_selesai']}), dari {s['total_menu']} menu terdapat "
        f"{s['menu_kritis']} menu KRITIS, {s['menu_waspada']} WASPADA, dan {s['menu_aman']} AMAN; "
        f"{s['menu_perlu_restok']} menu disarankan restok dengan total {fmt_int(s['total_unit_restok'])} unit."
    )
    naik = facts["tren_menu"]["naik"]
    if naik:
        n = naik[0]
        ringkasan += f" Kenaikan penjualan 7 hari terbesar: {n['nama_menu']} ({fmt_num(n['tren_7_hari_persen'])}%)."
    if s.get("menu_data_tidak_lengkap"):
        ringkasan += f" {s['menu_data_tidak_lengkap']} menu belum punya data stok sehingga restoknya belum dihitung."

    prioritas = [{"menu_id": p["menu_id"], "alasan": _reason(p)} for p in facts["prioritas_restok"]]
    if s["menu_perlu_restok"] == 0:
        saran = "Stok seluruh menu saat ini mencukupi; pantau kembali setelah transaksi berikutnya."
    else:
        saran = (
            f"Dahulukan restok {facts['jumlah_menu_prioritas']} menu prioritas di atas sesuai urutan, "
            "lalu perbarui stok setelah barang masuk agar rekomendasi dihitung ulang."
        )
    return {"ringkasan": ringkasan, "prioritas_restok": prioritas, "saran_tindakan": saran}
