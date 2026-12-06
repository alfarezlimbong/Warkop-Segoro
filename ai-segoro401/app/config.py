"""Konfigurasi layanan dari environment variable (tidak ada rahasia di kode).

Untuk pengembangan lokal, variabel boleh ditaruh di file `.env` (di-gitignore). Variabel yang sudah ada di
environment TIDAK ditimpa oleh `.env`.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8-sig").splitlines():  # utf-8-sig: aman bila editor Windows menambah BOM
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key, value = key.strip(), value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    # Model & data
    model_path: Path
    master_menu_path: Path
    # Autentikasi layanan (backend FS -> AE). Kosong = tanpa autentikasi (hanya untuk pengembangan lokal).
    service_api_key: str
    cors_origins: list[str]
    # Generative AI (kunci HANYA di server)
    llm_provider: str  # "gemini" | "none"
    gemini_api_key: str
    gemini_model: str
    llm_timeout_seconds: float
    llm_cache_ttl_seconds: int
    llm_failure_threshold: int
    llm_cooldown_seconds: int
    llm_quota_cooldown_seconds: int


def load_settings() -> Settings:
    _load_dotenv(ROOT / ".env")
    origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
    return Settings(
        model_path=Path(os.environ.get("MODEL_PATH", ROOT / "models" / "demand_model.joblib")),
        master_menu_path=Path(os.environ.get("MASTER_MENU_PATH", ROOT / "data" / "simulasi_master_menu_warkop_segoro401.csv")),
        service_api_key=os.environ.get("SERVICE_API_KEY", ""),
        cors_origins=origins,
        llm_provider=os.environ.get("LLM_PROVIDER", "gemini").strip().lower(),
        gemini_api_key=os.environ.get("GEMINI_API_KEY", ""),
        gemini_model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"),
        llm_timeout_seconds=_float("LLM_TIMEOUT_SECONDS", 12.0),
        llm_cache_ttl_seconds=_int("LLM_CACHE_TTL_SECONDS", 600),
        llm_failure_threshold=_int("LLM_FAILURE_THRESHOLD", 3),
        llm_cooldown_seconds=_int("LLM_COOLDOWN_SECONDS", 60),
        llm_quota_cooldown_seconds=_int("LLM_QUOTA_COOLDOWN_SECONDS", 300),
    )
