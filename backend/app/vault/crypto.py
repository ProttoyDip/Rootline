"""Field-level encryption (Fernet: AES-128-CBC + HMAC). The key comes only from the environment."""
from __future__ import annotations

import base64
import hashlib
import logging

from cryptography.fernet import Fernet, InvalidToken

from app.config import settings

log = logging.getLogger(__name__)


def _fernet() -> Fernet:
    key = settings.field_encryption_key
    if key and not key.startswith("generate-with"):
        return Fernet(key.encode())
    if settings.env == "production":
        raise RuntimeError("FIELD_ENCRYPTION_KEY is required in production")
    # Development only: a stable key derived from SESSION_SECRET so local data survives restarts.
    log.warning("FIELD_ENCRYPTION_KEY not set; using a development-only derived key")
    digest = hashlib.sha256(("rootline-dev:" + settings.session_secret).encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


_F = _fernet()


def encrypt(data: bytes) -> bytes:
    return _F.encrypt(data)


def decrypt(token: bytes) -> bytes:
    try:
        return _F.decrypt(token)
    except InvalidToken as exc:  # pragma: no cover - key rotated or data tampered
        raise ValueError("could not decrypt field") from exc


def encrypt_str(text: str) -> bytes:
    return encrypt(text.encode("utf-8"))


def decrypt_str(token: bytes | None) -> str | None:
    return None if token is None else decrypt(token).decode("utf-8")


def mask_a_number(a: str | None) -> str | None:
    if not a:
        return None
    digits = "".join(ch for ch in a if ch.isdigit())
    return f"A-•••-•••-{digits[-3:]}" if len(digits) >= 3 else "A-•••"
