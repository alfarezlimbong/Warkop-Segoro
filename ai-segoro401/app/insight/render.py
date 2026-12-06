"""Render keluaran insight menjadi teks akhir. Angka restok/estimasi/stok berasal dari FAKTA lewat template,
BUKAN dari tulisan LLM, sehingga identik pada mode genai maupun fallback."""

from __future__ import annotations

from typing import Any

from app.text import disclaimer_for, fmt_num


def render_text(insight: dict[str, Any], facts: dict[str, Any], mode: str) -> str:
    by_id = {p["menu_id"]: p for p in facts["prioritas_restok"]}
    label = "Ringkasan AI" if mode == "genai" else "Ringkasan otomatis (mode cadangan, tanpa layanan AI)"
    lines = [f"[{label} | data: {facts['label_data']}]", "", insight["ringkasan"].strip(), "", "Prioritas restok:"]
    if not insight["prioritas_restok"]:
        lines.append("- Tidak ada menu yang perlu restok saat ini.")
    for item in insight["prioritas_restok"]:
        p = by_id[item["menu_id"]]
        kisaran = p.get("kisaran_kebutuhan_3_hari")
        rng = f", kisaran {fmt_num(kisaran['bawah'])}-{fmt_num(kisaran['atas'])}" if kisaran and kisaran.get("bawah") is not None else ""
        lines.append(
            f"- {p['nama_menu']} ({p['menu_id']}): restok {fmt_num(p['restok_disarankan'])} {p['satuan']} "
            f"(estimasi 3 hari {fmt_num(p['estimasi_kebutuhan_3_hari'])} {p['satuan']}{rng}; "
            f"stok saat ini {fmt_num(p['stok_saat_ini'])}; stok aman {fmt_num(p['stok_aman'])}; status {p['status_risiko']}). "
            f"{item['alasan'].strip()}"
        )
    lines += ["", "Saran tindakan:", insight["saran_tindakan"].strip(), "", "Catatan: " + disclaimer_for(facts["label_data"])]
    return "\n".join(lines)
