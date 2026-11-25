"""ROUTE: a transparent risk score. Every point comes from a named factor shown to the reviewer."""
from __future__ import annotations

from datetime import datetime
from typing import Any

DAYS_BANDS = [(10, 40), (21, 25), (45, 15)]  # days to deadline -> points
DETENTION = 45
MISSING_EVIDENCE = 30
LANGUAGE = 10


def score(*, days_to_deadline: int | None, detained: bool, missing_evidence: list[str], language: str) -> tuple[int, list[dict[str, Any]]]:
    factors: list[dict[str, Any]] = []
    if days_to_deadline is not None:
        pts = next((p for limit, p in DAYS_BANDS if days_to_deadline <= limit), 5)
        factors.append({"name": "days_to_deadline", "value": str(days_to_deadline), "points": pts})
    if detained:
        factors.append({"name": "detention", "value": "detained", "points": DETENTION})
    if missing_evidence:
        factors.append({"name": "missing_evidence", "value": ", ".join(missing_evidence), "points": MISSING_EVIDENCE})
    if language and language != "en":
        factors.append({"name": "language", "value": language, "points": LANGUAGE})
    return min(100, sum(f["points"] for f in factors)), factors


def days_until(due: datetime | None, now: datetime) -> int | None:
    if not due:
        return None
    return (due.date() - now.date()).days
