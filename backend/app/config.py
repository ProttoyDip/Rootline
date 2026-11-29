"""Settings from the environment. `.env` is read if present; real env vars win."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent


def _load_dotenv() -> None:
    for candidate in (ROOT_DIR / ".env", BACKEND_DIR / ".env"):
        if not candidate.exists():
            continue
        for raw in candidate.read_text(encoding="utf-8").splitlines():
            line = raw.split(" #", 1)[0].strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


def _split(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip() and "xxxx" not in v and "yyyy" not in v]


@dataclass
class Settings:
    env: str = "development"
    database_url: str = "sqlite:///./rootline.db"
    nvidia_api_keys: list[str] = field(default_factory=list)
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    tavily_api_keys: list[str] = field(default_factory=list)
    openrouter_api_keys: list[str] = field(default_factory=list)
    field_encryption_key: str = ""
    session_secret: str = "change-me"
    web_origin: str = "http://localhost:3000"
    notifier: str = "simulator"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    ai_mode: str = "live"
    tick_secret: str = "change-me"
    upload_max_bytes: int = 10 * 1024 * 1024
    session_days: int = 14

    @property
    def ai_available(self) -> bool:
        return self.ai_mode == "live" and bool(self.nvidia_api_keys or self.openrouter_api_keys)

    @property
    def search_available(self) -> bool:
        return self.ai_mode == "live" and bool(self.tavily_api_keys)


def load_settings() -> Settings:
    _load_dotenv()
    e = os.environ.get
    return Settings(
        env=e("ROOTLINE_ENV", "development"),
        database_url=e("DATABASE_URL", "sqlite:///./rootline.db"),
        nvidia_api_keys=_split(e("NVIDIA_API_KEYS", "")),
        nvidia_base_url=e("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1"),
        tavily_api_keys=_split(e("TAVILY_API_KEYS", "")),
        openrouter_api_keys=_split(e("OPENROUTER_API_KEYS", "")),
        field_encryption_key=e("FIELD_ENCRYPTION_KEY", ""),
        session_secret=e("SESSION_SECRET", "change-me"),
        web_origin=e("WEB_ORIGIN", "http://localhost:3000"),
        notifier=e("NOTIFIER", "simulator").split()[0],
        smtp_host=e("SMTP_HOST", "") or "smtp.gmail.com",
        smtp_port=int(e("SMTP_PORT", "") or 587),
        smtp_user=e("SMTP_USER", ""),
        smtp_password=e("SMTP_PASSWORD", "").replace(" ", ""),  # Google shows app passwords with spaces
        smtp_from=e("SMTP_FROM", ""),
        ai_mode=e("AI_MODE", "live").split()[0],
        tick_secret=e("TICK_SECRET", "change-me").split()[0],
    )


settings = load_settings()
