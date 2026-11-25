"""RULE: pure functions over versioned rules/*.yaml (plus attorney-approved overrides).

Every row has value, source_url, effective_from, review_by and reviewed_by. A row past review_by
returns StaleRule: the UI says "check the official source" and never shows the old value as current.
Rules change only through a reviewed rule_change (Policy Radar) or a commit.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from app.clock import clock
from app.config import BACKEND_DIR

RULES_DIR = BACKEND_DIR / "rules"


@dataclass(frozen=True)
class RuleRef:
    rule_id: str
    version: str
    source_url: str
    effective_from: str
    review_by: str
    reviewed_by: str

    def to_dict(self) -> dict[str, Any]:
        return {"rule_id": self.rule_id, "version": self.version, "source_url": self.source_url,
                "effective_from": self.effective_from, "review_by": self.review_by, "reviewed_by": self.reviewed_by}


@dataclass(frozen=True)
class Rule:
    value: Any
    ref: RuleRef
    extra: dict[str, Any]


@dataclass(frozen=True)
class StaleRule:
    rule_id: str
    source_url: str
    message: str = "Check the official source"

    def to_dict(self) -> dict[str, Any]:
        return {"stale": True, "rule_id": self.rule_id, "source_url": self.source_url, "message": self.message}


class RuleMissing(KeyError):
    pass


@lru_cache(maxsize=None)
def load_file(name: str, rules_dir: Path = RULES_DIR) -> dict[str, Any]:
    data = yaml.safe_load((rules_dir / f"{name}.yaml").read_text(encoding="utf-8"))
    return data if isinstance(data, dict) else {}


_overrides: dict[tuple[str, str], dict[str, Any]] = {}


def set_override(file: str, key: str, row: dict[str, Any]) -> None:
    """Called when an attorney approves a rule_change (and on startup from the DB)."""
    _overrides[(file, key)] = row


def clear_overrides() -> None:
    _overrides.clear()


def _as_date(v: Any) -> date:
    return v if isinstance(v, date) else date.fromisoformat(str(v))


def get(file: str, key: str, *, today: date | None = None) -> Rule | StaleRule:
    data = load_file(file)
    row = _overrides.get((file, key)) or (data.get("rows") or {}).get(key)
    if row is None:
        raise RuleMissing(f"{file}:{key}")
    version = str(row.get("version") or data.get("version", "1"))
    today = today or clock.now().date()
    rule_id = f"{file}:{key}"
    if _as_date(row["review_by"]) < today or _as_date(row["effective_from"]) > today:
        return StaleRule(rule_id=rule_id, source_url=row["source_url"])
    ref = RuleRef(rule_id=rule_id, version=version, source_url=row["source_url"],
                  effective_from=str(row["effective_from"]), review_by=str(row["review_by"]),
                  reviewed_by=str(row.get("reviewed_by", "")))
    extra = {k: v for k, v in row.items() if k not in {"value", "source_url", "effective_from", "review_by", "reviewed_by", "version"}}
    return Rule(value=row["value"], ref=ref, extra=extra)


def require(file: str, key: str) -> Rule:
    """For internal computations that must not proceed on a stale rule."""
    r = get(file, key)
    if isinstance(r, StaleRule):
        raise RuleStale(r)
    return r


class RuleStale(Exception):
    def __init__(self, stale: StaleRule) -> None:
        super().__init__(stale.rule_id)
        self.stale = stale


def ref_or_stale(r: Rule | StaleRule) -> dict[str, Any]:
    return r.to_dict() if isinstance(r, StaleRule) else r.ref.to_dict()
