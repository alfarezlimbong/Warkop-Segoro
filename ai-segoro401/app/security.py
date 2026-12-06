"""Autentikasi antar-server (backend FS -> layanan AE) memakai header `X-API-Key`.

Bila SERVICE_API_KEY tidak diset, autentikasi dimatikan (hanya untuk pengembangan lokal) dan peringatan dicatat
saat startup. Kunci ini TIDAK PERNAH boleh ada di frontend: hanya backend FS yang memegangnya.
"""

from __future__ import annotations

import secrets

from fastapi import Request, Security
from fastapi.security import APIKeyHeader

from app.errors import ApiError

_header = APIKeyHeader(name="X-API-Key", auto_error=False, description="Kunci layanan (hanya dipegang backend FS)")


async def require_api_key(request: Request, provided: str | None = Security(_header)) -> None:
    expected: str = request.app.state.settings.service_api_key
    if not expected:
        return
    if not provided or not secrets.compare_digest(provided.encode(), expected.encode()):
        raise ApiError(401, "unauthorized", "API key tidak valid atau tidak dikirim (header X-API-Key).")
