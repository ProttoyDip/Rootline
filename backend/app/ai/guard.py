"""NemoGuard content-safety check on AI input and output, where available (docs/MODELS.md).

The guard model returns JSON like {"User Safety": "safe"} or {"User Safety": "unsafe", "Safety Categories": "..."}.
If the guard is unavailable we don't block the person: the result says "unchecked", and the AI text still
passes every other control (citations, needs_check, the fixed rights screen).
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

from app.ai.client import AIClient, ai
from app.ai.keypool import ProviderUnavailable


@dataclass(frozen=True)
class GuardResult:
    status: str  # safe | unsafe | unchecked
    categories: str | None = None

    @property
    def blocked(self) -> bool:
        return self.status == "unsafe"


def check(text: str, *, role: str = "user", client: AIClient = ai) -> GuardResult:
    if not text.strip():
        return GuardResult("safe")
    messages = [{"role": "user", "content": text[:4000]}] if role == "user" else [
        {"role": "user", "content": "(context)"}, {"role": "assistant", "content": text[:4000]}]
    try:
        raw = client.chat("guard.v1", messages, model="guard", timeout=15)
    except ProviderUnavailable:
        return GuardResult("unchecked")
    m = re.search(r"\{.*\}", raw, re.S)
    try:
        data = json.loads(m.group(0)) if m else {}
    except ValueError:
        return GuardResult("unchecked")
    key = "Response Safety" if role == "assistant" and "Response Safety" in data else "User Safety"
    verdict = str(data.get(key, "")).lower()
    if verdict not in {"safe", "unsafe"}:
        return GuardResult("unchecked")
    return GuardResult(verdict, data.get("Safety Categories"))
