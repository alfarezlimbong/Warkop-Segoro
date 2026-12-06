"""Orkestrasi Generative AI Business Insight.

Alur: bangun FAKTA terverifikasi -> (cache?) -> panggil LLM dengan timeout -> parse JSON -> validasi struktur
dan KONSISTENSI ANGKA -> render teks. Kegagalan apa pun (tidak dikonfigurasi, timeout, kuota, kunci salah,
JSON rusak, angka menyimpang) berujung pada narasi fallback deterministik; endpoint tidak pernah gagal hanya
karena layanan generatif bermasalah.

Circuit breaker: kegagalan beruntun transport (timeout/jaringan/5xx) membuka sirkuit sementara; kuota habis atau
kunci/model ditolak membuka sirkuit lebih lama. Selama terbuka, tidak ada panggilan ke layanan generatif
(menghemat kuota & latensi) dan fallback dipakai langsung.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
import time
from collections import OrderedDict
from typing import Any, Callable

from app.config import Settings
from app.insight.facts import allowed_menu_ids, allowed_numbers, build_facts, facts_json, mask_terms
from app.insight.fallback import generate_fallback
from app.insight.llm import LLMClient, LLMError
from app.insight.prompt import SYSTEM_PROMPT, build_user_prompt
from app.insight.render import render_text
from app.insight.validator import validate_insight

log = logging.getLogger("ae.insight")
_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)
_TRANSPORT_KINDS = {"timeout", "network", "http"}
_LONG_COOLDOWN_KINDS = {"quota", "auth"}
CACHE_MAX = 128


class InsightService:
    def __init__(self, settings: Settings, client: LLMClient | None, clock: Callable[[], float] = time.monotonic):
        self.s = settings
        self.client = client
        self._clock = clock
        self._fail_count = 0
        self._open_until = 0.0
        self._open_kind: str | None = None
        self._cache: "OrderedDict[str, tuple[float, dict[str, Any]]]" = OrderedDict()

    # ---------------------------------------------------------------- status
    def status(self) -> dict[str, Any]:
        now = self._clock()
        is_open = now < self._open_until
        return {
            "provider": self.client.name if self.client else "none",
            "configured": self.client is not None,
            "circuit": "open" if is_open else "closed",
            "circuit_reason": self._open_kind if is_open else None,
            "retry_in_seconds": round(self._open_until - now, 1) if is_open else 0,
        }

    # ---------------------------------------------------------------- breaker
    def _record_failure(self, kind: str) -> None:
        if kind in _LONG_COOLDOWN_KINDS:
            self._open_until = self._clock() + self.s.llm_quota_cooldown_seconds
            self._open_kind = kind
            self._fail_count = 0
        elif kind in _TRANSPORT_KINDS:
            self._fail_count += 1
            if self._fail_count >= self.s.llm_failure_threshold:
                self._open_until = self._clock() + self.s.llm_cooldown_seconds
                self._open_kind = kind
                self._fail_count = 0

    # ---------------------------------------------------------------- cache
    def _cache_get(self, key: str) -> dict[str, Any] | None:
        hit = self._cache.get(key)
        if not hit:
            return None
        if self._clock() >= hit[0]:
            self._cache.pop(key, None)
            return None
        self._cache.move_to_end(key)
        return hit[1]

    def _cache_put(self, key: str, value: dict[str, Any]) -> None:
        self._cache[key] = (self._clock() + self.s.llm_cache_ttl_seconds, value)
        self._cache.move_to_end(key)
        while len(self._cache) > CACHE_MAX:
            self._cache.popitem(last=False)

    # ---------------------------------------------------------------- main
    async def generate(self, recommendation: dict[str, Any], kpi_summary: dict[str, Any] | None) -> dict[str, Any]:
        t0 = time.perf_counter()
        facts = build_facts(recommendation, kpi_summary)  # InsightInputError -> 422 di lapisan HTTP
        fj = facts_json(facts)
        allowed = allowed_numbers(facts)
        ids = allowed_menu_ids(facts)
        masks = mask_terms(facts)
        model_name = self.client.name if self.client else "none"
        cache_key = hashlib.sha256((model_name + "|" + fj).encode()).hexdigest()

        cached = self._cache_get(cache_key)
        if cached is not None:
            return {**cached, "cached": True, "latency_ms": int((time.perf_counter() - t0) * 1000)}

        reason: str | None = None
        insight: dict[str, Any] | None = None
        validation = None

        if self.client is None:
            reason = "llm_not_configured"
        elif self._clock() < self._open_until:
            reason = f"circuit_open:{self._open_kind}"
        else:
            try:
                raw = await asyncio.wait_for(
                    self.client.generate_json(SYSTEM_PROMPT, build_user_prompt(fj), self.s.llm_timeout_seconds),
                    timeout=self.s.llm_timeout_seconds + 1.0,
                )
                self._fail_count = 0
                parsed = self._parse(raw)
                if parsed is None:
                    reason = "invalid_json"
                else:
                    validation = validate_insight(parsed, allowed, ids, mask_terms=masks)
                    if validation.ok:
                        insight = self._merge_with_facts(parsed, facts)
                    else:
                        reason = "validation_failed: " + "; ".join(validation.problems)[:300]
            except asyncio.TimeoutError:
                reason = "timeout"
                self._record_failure("timeout")
            except LLMError as exc:
                reason = exc.kind
                self._record_failure(exc.kind)
                log.warning("LLM gagal (%s): %s", exc.kind, exc)

        if insight is not None:
            mode = "genai"
        else:
            mode = "deterministic_fallback"
            insight = generate_fallback(facts)
            validation = validate_insight(insight, allowed, ids, mask_terms=masks)  # self-check: fallback harus lolos validator yang sama
            if not validation.ok:
                log.error("Self-check fallback GAGAL: %s", validation.problems)

        result = {
            "status": "success",
            "mode": mode,
            "fallback_reason": reason if mode == "deterministic_fallback" else None,
            "data_label": facts["label_data"],
            "insight_text": render_text(insight, facts, mode),
            "insight": insight,
            "metrics_verified": {
                "ringkasan_stok": facts["ringkasan_stok"],
                "jumlah_menu_prioritas": facts["jumlah_menu_prioritas"],
                "angka_dari_sistem": True,
            },
            "validation": {
                "passed": bool(validation and validation.ok),
                "checked_numbers": validation.checked_numbers if validation else 0,
                "unmatched_numbers": validation.unmatched_numbers if validation else [],
                "problems": validation.problems if validation else [],
            },
            "model": self.client.name if (mode == "genai" and self.client) else None,
            "latency_ms": int((time.perf_counter() - t0) * 1000),
            "cached": False,
        }
        if mode == "genai":
            self._cache_put(cache_key, result)
        return result

    # ---------------------------------------------------------------- helpers
    @staticmethod
    def _parse(raw: str) -> dict[str, Any] | None:
        text = _FENCE_RE.sub("", raw.strip())
        try:
            obj = json.loads(text)
        except ValueError:
            return None
        return obj if isinstance(obj, dict) else None

    @staticmethod
    def _merge_with_facts(parsed: dict[str, Any], facts: dict[str, Any]) -> dict[str, Any]:
        """Struktur prioritas ditentukan FAKTA (urutan & kelengkapan); LLM menyumbang teks alasan.
        Menu yang tidak diberi alasan oleh LLM memakai alasan deterministik."""
        fb = {p["menu_id"]: p["alasan"] for p in generate_fallback(facts)["prioritas_restok"]}
        llm_reason = {p["menu_id"]: p["alasan"] for p in parsed.get("prioritas_restok", [])}
        return {
            "ringkasan": parsed["ringkasan"].strip(),
            "prioritas_restok": [{"menu_id": p["menu_id"], "alasan": llm_reason.get(p["menu_id"], fb[p["menu_id"]])} for p in facts["prioritas_restok"]],
            "saran_tindakan": parsed["saran_tindakan"].strip(),
        }
