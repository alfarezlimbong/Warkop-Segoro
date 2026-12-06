"""Validator konsistensi angka: setiap angka pada narasi LLM HARUS berasal dari FAKTA yang diberikan.

Pendekatan: ekstrak semua token angka dari teks (format Indonesia: titik ribuan, koma desimal), lalu cocokkan
ke himpunan angka yang diizinkan. Pembulatan (round/floor/ceil, 1-2 desimal) terhadap angka fakta diizinkan;
angka lain yang tidak ada di fakta (hasil hitung/karangan model) -> narasi ditolak dan diganti fallback.

Keterbatasan (didokumentasikan): validator memeriksa ANGKA, bukan makna kalimat. Kalimat yang salah tafsir tanpa
angka baru lolos; karena itu prompt melarang opini tanpa dasar dan angka restok/estimasi dirender dari template
oleh kode (bukan ditulis LLM).
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from typing import Any, Iterable

_ID_RE = re.compile(r"\bMNU-\d+\b")
_DATE_RE = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
_TOKEN_RE = re.compile(r"\d+(?:[.,]\d+)*")
_THOUSAND_RE = re.compile(r"^\d{1,3}(\.\d{3})+$")

MAX_FIELD_CHARS = {"ringkasan": 700, "alasan": 320, "saran_tindakan": 450}


def _parse_token(tok: str) -> float:
    if "." in tok and "," in tok:
        return float(tok.replace(".", "").replace(",", "."))
    if "," in tok:
        return float(tok.replace(",", "."))
    if "." in tok:
        if _THOUSAND_RE.match(tok):
            return float(tok.replace(".", ""))
        return float(tok)
    return float(tok)


def extract_numbers(text: str) -> list[float]:
    """Angka pada teks, mengabaikan ID menu (MNU-001) dan tanggal ISO."""
    t = _ID_RE.sub(" ", text)
    t = _DATE_RE.sub(" ", t)
    out = []
    for tok in _TOKEN_RE.findall(t):
        try:
            out.append(_parse_token(tok))
        except ValueError:
            continue
    return out


def date_components(text: str) -> list[float]:
    return [float(int(g)) for m in _DATE_RE.finditer(text) for g in m.groups()]


def collect_allowed(obj: Any, skip_keys: frozenset[str] = frozenset()) -> set[float]:
    """Kumpulkan semua angka dari struktur fakta (daun numerik + angka di dalam string).

    `skip_keys`: kunci dict yang nilainya TIDAK ditambang (mis. nama menu, yang berasal dari input luar dan
    bisa disusupi angka). Angka pada nilai tersebut tidak menjadi "angka yang diizinkan".
    """
    out: set[float] = set()

    def rec(o: Any) -> None:
        if isinstance(o, bool) or o is None:
            return
        if isinstance(o, (int, float)):
            if math.isfinite(o):
                # Besaran (nilai mutlak): arah perubahan di teks Indonesia ditulis dengan kata ("turun 1,9%"),
                # bukan tanda minus. Arah salah tidak terdeteksi oleh validator angka (lihat keterbatasan di atas).
                out.add(abs(float(o)))
        elif isinstance(o, str):
            out.update(extract_numbers(o))
            out.update(date_components(o))
        elif isinstance(o, dict):
            for k, v in o.items():
                if k not in skip_keys:
                    rec(v)
        elif isinstance(o, (list, tuple)):
            for v in o:
                rec(v)

    rec(obj)
    return out


def _expand(allowed: Iterable[float]) -> list[float]:
    s: set[float] = set()
    for a in allowed:
        s.update({a, float(round(a)), float(math.floor(a)), float(math.ceil(a)), round(a, 1), round(a, 2)})
    return sorted(s)


@dataclass
class NumberCheck:
    checked: int = 0
    unmatched: list[float] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.unmatched


def _mask(text: str, terms: Iterable[str]) -> str:
    """Hapus istilah baku (nama menu) dari teks sebelum angka diekstrak: digit di dalam nama bukan klaim angka."""
    for t in sorted({t for t in terms if t}, key=len, reverse=True):
        text = text.replace(t, " ")
    return text


def check_numbers(texts: Iterable[str], allowed: set[float], mask_terms: Iterable[str] = ()) -> NumberCheck:
    pool = _expand(allowed)
    res = NumberCheck()
    mask_terms = list(mask_terms)
    for text in texts:
        for v in extract_numbers(_mask(text, mask_terms)):
            res.checked += 1
            if not any(math.isclose(v, a, rel_tol=0.0, abs_tol=1e-6) for a in pool):
                res.unmatched.append(v)
    return res


@dataclass
class InsightValidation:
    ok: bool
    problems: list[str]
    checked_numbers: int
    unmatched_numbers: list[float]


def validate_insight(
    obj: Any, allowed_numbers: set[float], allowed_menu_ids: list[str], max_priority: int = 5, mask_terms: Iterable[str] = ()
) -> InsightValidation:
    """Validasi struktur + konsistensi angka keluaran LLM (sudah di-parse dari JSON)."""
    problems: list[str] = []
    texts: list[str] = []

    if not isinstance(obj, dict):
        return InsightValidation(False, ["keluaran bukan objek JSON"], 0, [])

    for key in ("ringkasan", "saran_tindakan"):
        v = obj.get(key)
        if not isinstance(v, str) or not v.strip():
            problems.append(f"field '{key}' kosong atau bukan teks")
        elif len(v) > MAX_FIELD_CHARS[key]:
            problems.append(f"field '{key}' terlalu panjang ({len(v)} > {MAX_FIELD_CHARS[key]})")
        else:
            texts.append(v)

    pr = obj.get("prioritas_restok")
    if not isinstance(pr, list):
        problems.append("field 'prioritas_restok' harus berupa array")
        pr = []
    if len(pr) > max_priority:
        problems.append(f"'prioritas_restok' melebihi {max_priority} item")
    seen: set[str] = set()
    for i, item in enumerate(pr):
        if not isinstance(item, dict):
            problems.append(f"prioritas_restok[{i}] bukan objek")
            continue
        mid, why = item.get("menu_id"), item.get("alasan")
        if mid not in allowed_menu_ids:
            problems.append(f"prioritas_restok[{i}].menu_id '{mid}' tidak ada di fakta")
        elif mid in seen:
            problems.append(f"prioritas_restok[{i}].menu_id '{mid}' duplikat")
        else:
            seen.add(mid)
        if not isinstance(why, str) or not why.strip():
            problems.append(f"prioritas_restok[{i}].alasan kosong")
        elif len(why) > MAX_FIELD_CHARS["alasan"]:
            problems.append(f"prioritas_restok[{i}].alasan terlalu panjang")
        else:
            texts.append(why)

    chk = check_numbers(texts, allowed_numbers, mask_terms)
    if not chk.ok:
        problems.append(f"angka tidak ada di fakta: {chk.unmatched}")
    return InsightValidation(not problems, problems, chk.checked, chk.unmatched)
