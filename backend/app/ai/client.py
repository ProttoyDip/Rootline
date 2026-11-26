"""NVIDIA API Catalog client (OpenAI-compatible) with the key pool and fixture mode.

Fixture mode (AI_MODE=fixtures) answers from recorded files in backend/fixtures/ai/, keyed by
prompt id and a hash of the input. A missing fixture raises ProviderUnavailable, never a fake answer.
"""
from __future__ import annotations

import hashlib
import json
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx

from app.ai.keypool import RETRYABLE, KeyPool, ProviderUnavailable
from app.config import BACKEND_DIR, Settings, settings

log = logging.getLogger(__name__)
FIXTURES = BACKEND_DIR / "fixtures" / "ai"
PROMPTS = Path(__file__).parent / "prompts"

# Confirmed callable on 2026-11-26 with GET /v1/models plus a probe call. See docs/MODELS.md.
MODELS = {
    "text": "nvidia/nemotron-3.5-lightning-30b-a3b",
    "vision": "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "guard": "nvidia/llama-3.1-nemotron-safety-guard-8b-v3",
    "embed": "nvidia/nemotron-3.5-embed-1b",
    "audio": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",  # speech to text; NVIDIA only, no OpenRouter fallback
}


def prompt(name: str) -> str:
    return (PROMPTS / f"{name}.md").read_text(encoding="utf-8")


def input_hash(payload: Any) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


# Fallback when every NVIDIA key fails. Same model family; never the ":free" endpoints (they may log prompts).
OPENROUTER_MODELS = {
    "text": "nvidia/nemotron-3.5-lightning",
    "vision": "nvidia/nemotron-3.5-super-vl",
    "guard": "nvidia/nemotron-3.5-content-safety",
}


@dataclass
class Provider:
    name: str
    base_url: str
    pool: KeyPool
    models: dict[str, str]


class AIClient:
    def __init__(self, cfg: Settings = settings, transport: httpx.BaseTransport | None = None) -> None:
        self.cfg = cfg
        self._transport = transport
        self.providers = [p for p in (
            Provider("nvidia", cfg.nvidia_base_url, KeyPool("nvidia", cfg.nvidia_api_keys), MODELS),
            Provider("openrouter", "https://openrouter.ai/api/v1", KeyPool("openrouter", cfg.openrouter_api_keys),
                     OPENROUTER_MODELS),
        ) if p.pool.keys]
        self.last_provider: str | None = None

    @property
    def pool(self) -> KeyPool:
        """The primary pool (NVIDIA). Kept for tests and model listing."""
        return self.providers[0].pool if self.providers else KeyPool("nvidia", [])

    @property
    def mode(self) -> str:
        if self.cfg.ai_mode == "fixtures":
            return "fixtures"
        return "live" if self.providers else "unavailable"

    def _fixture_path(self, prompt_id: str, payload: Any) -> Path:
        return FIXTURES / f"{prompt_id}.{input_hash(payload)}.json"

    def record_fixture(self, prompt_id: str, payload: Any, content: str) -> Path:
        FIXTURES.mkdir(parents=True, exist_ok=True)
        path = self._fixture_path(prompt_id, payload)
        path.write_text(json.dumps({"prompt_id": prompt_id, "content": content}, ensure_ascii=False, indent=2),
                        encoding="utf-8")
        return path

    def chat(self, prompt_id: str, messages: list[dict[str, Any]], *, model: str = "text",
             timeout: float = 20.0, json_mode: bool = False) -> str:
        payload = {"model": model, "messages": messages}
        if self.mode == "fixtures":
            path = self._fixture_path(prompt_id, payload)
            if not path.exists():
                raise ProviderUnavailable("nvidia-fixtures")
            return str(json.loads(path.read_text(encoding="utf-8"))["content"])
        if not self.providers:
            raise ProviderUnavailable("nvidia")
        last: ProviderUnavailable | None = None
        for prov in self.providers:
            if model not in prov.models and "/" not in model:
                continue
            try:
                out = self._call(prov, messages, prov.models.get(model, model), timeout, json_mode)
                self.last_provider = prov.name
                return out
            except ProviderUnavailable as exc:
                last = exc
        raise last or ProviderUnavailable("ai")

    def _call(self, prov: Provider, messages: list[dict[str, Any]], model_id: str, timeout: float,
              json_mode: bool) -> str:
        body: dict[str, Any] = {"model": model_id, "messages": messages, "temperature": 0}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        for _ in range(len(prov.pool.keys)):
            idx, key = prov.pool.take()
            try:
                with httpx.Client(base_url=prov.base_url, timeout=timeout, transport=self._transport) as c:
                    r = c.post("/chat/completions", json=body, headers={"Authorization": f"Bearer {key}"})
            except httpx.HTTPError as exc:
                prov.pool.mark_failed(idx, type(exc).__name__)
                continue
            if r.status_code == 200:
                return str(r.json()["choices"][0]["message"]["content"])
            if r.status_code in RETRYABLE:
                prov.pool.mark_failed(idx, f"HTTP {r.status_code}")
                continue
            log.error("%s %s returned HTTP %s", prov.name, prov.pool.label(idx), r.status_code)
            raise ProviderUnavailable(prov.name, 60)
        prov.pool.mark_down()
        raise ProviderUnavailable(prov.name)

    def list_models(self) -> list[str]:
        prov = self.providers[0]
        _, key = prov.pool.take()
        with httpx.Client(base_url=prov.base_url, timeout=20, transport=self._transport) as c:
            r = c.get("/models", headers={"Authorization": f"Bearer {key}"})
        r.raise_for_status()
        return sorted(m["id"] for m in r.json().get("data", []))


ai = AIClient()
