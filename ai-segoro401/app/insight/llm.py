"""Klien LLM (Gemini via REST). Kunci API hanya dibaca dari environment server dan dikirim lewat header,
tidak pernah dimasukkan ke URL, log, atau pesan error.

Kegagalan diklasifikasikan agar service dapat memutuskan cooldown:
  timeout | quota (HTTP 429) | auth (400/401/403 kunci/izin) | http (5xx/lainnya) | network | blocked | empty
"""

from __future__ import annotations

from typing import Protocol

import httpx

GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class LLMError(Exception):
    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind


class LLMClient(Protocol):
    name: str

    async def generate_json(self, system: str, user: str, timeout: float) -> str: ...


class GeminiClient:
    def __init__(self, api_key: str, model: str, transport: httpx.AsyncBaseTransport | None = None):
        if not api_key:
            raise ValueError("GEMINI_API_KEY kosong")
        self._key = api_key
        self.model = model
        self.name = f"gemini:{model}"
        self._transport = transport

    async def generate_json(self, system: str, user: str, timeout: float) -> str:
        url = f"{GEMINI_BASE}/{self.model}:generateContent"
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 2048,  # lega: model 'thinking' ikut memakai kuota ini
                "responseMimeType": "application/json",
            },
        }
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(timeout), transport=self._transport) as client:
                resp = await client.post(url, json=body, headers={"x-goog-api-key": self._key, "Content-Type": "application/json"})
        except httpx.TimeoutException as exc:
            raise LLMError("timeout", f"Timeout memanggil layanan generatif ({type(exc).__name__})") from None
        except httpx.HTTPError as exc:
            raise LLMError("network", f"Gagal terhubung ke layanan generatif ({type(exc).__name__})") from None

        if resp.status_code == 429:
            raise LLMError("quota", "Kuota/batas laju layanan generatif habis (HTTP 429)")
        if resp.status_code in (400, 401, 403):
            raise LLMError("auth", f"Layanan generatif menolak permintaan (HTTP {resp.status_code}): kunci/izin/model tidak valid")
        if resp.status_code >= 400:
            raise LLMError("http", f"Layanan generatif error (HTTP {resp.status_code})")

        try:
            data = resp.json()
        except ValueError:
            raise LLMError("empty", "Respons layanan generatif bukan JSON") from None
        if (data.get("promptFeedback") or {}).get("blockReason"):
            raise LLMError("blocked", "Permintaan diblokir oleh layanan generatif")
        cands = data.get("candidates") or []
        if not cands:
            raise LLMError("empty", "Respons layanan generatif tidak memuat kandidat")
        cand = cands[0]
        if cand.get("finishReason") in ("SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST"):
            raise LLMError("blocked", f"Keluaran diblokir ({cand.get('finishReason')})")
        parts = (cand.get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict) and not p.get("thought")).strip()
        if cand.get("finishReason") == "MAX_TOKENS" or not text:
            raise LLMError("empty", "Keluaran layanan generatif kosong atau terpotong")
        return text
