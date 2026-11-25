"""Round-robin key pool. A failing key cools for 60 s. Keys are never logged; logs say key#N."""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from app.clock import clock

log = logging.getLogger(__name__)

RETRYABLE = {429, 500, 502, 503, 504}


class ProviderUnavailable(Exception):
    """Every key failed, or the provider is marked down. The UI shows the manual path."""

    def __init__(self, provider: str, retry_after_s: int = 300) -> None:
        super().__init__(f"{provider} unavailable")
        self.provider = provider
        self.retry_after_s = retry_after_s


@dataclass
class KeyPool:
    name: str
    keys: list[str]
    cooldown: timedelta = timedelta(seconds=60)
    outage: timedelta = timedelta(minutes=5)
    _next: int = 0
    _cool_until: dict[int, datetime] = field(default_factory=dict)
    _down_until: datetime | None = None

    def __repr__(self) -> str:  # never show keys
        return f"KeyPool({self.name}, {len(self.keys)} keys)"

    def label(self, idx: int) -> str:
        return f"key#{idx + 1}"

    def available(self) -> list[int]:
        """Indexes of keys not cooling, in round-robin order from the cursor."""
        now = clock.now()
        if not self.keys or (self._down_until and now < self._down_until):
            return []
        n = len(self.keys)
        order = [(self._next + i) % n for i in range(n)]
        return [i for i in order if self._cool_until.get(i, now) <= now]

    def take(self) -> tuple[int, str]:
        idxs = self.available()
        if not idxs:
            raise ProviderUnavailable(self.name)
        i = idxs[0]
        self._next = (i + 1) % len(self.keys)
        return i, self.keys[i]

    def mark_failed(self, idx: int, reason: str) -> None:
        self._cool_until[idx] = clock.now() + self.cooldown
        log.warning("%s %s cooling for %ss (%s)", self.name, self.label(idx), int(self.cooldown.total_seconds()), reason)

    def mark_down(self) -> None:
        self._down_until = clock.now() + self.outage
        log.error("%s: every key failed; unavailable for %s min", self.name, int(self.outage.total_seconds() // 60))
