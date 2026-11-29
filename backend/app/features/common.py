"""Shared helpers for feature routes."""
from __future__ import annotations

from datetime import date, datetime, time
from functools import cache
from typing import Any
from zoneinfo import ZoneInfo

import yaml
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.keypool import ProviderUnavailable
from app.clock import as_utc, clock
from app.config import BACKEND_DIR
from app.engines.route import risk
from app.models import LOCALES, Case, Deadline, Household, Person, ReviewItem

CONTENT = BACKEND_DIR / "content"


@cache
def content(name: str) -> dict[str, Any]:
    return yaml.safe_load((CONTENT / f"{name}.yaml").read_text(encoding="utf-8"))


def locale_or_en(locale: str | None) -> str:
    return locale if locale in LOCALES else "en"


def unavailable(exc: ProviderUnavailable, manual_path: str) -> HTTPException:
    return HTTPException(503, detail={
        "code": "provider_unavailable",
        "message": "We can't do this automatically right now. You can do it by hand, or try again in a few minutes.",
        "retry_after_s": exc.retry_after_s, "manual_path": manual_path})


def bad_request(code: str, message: str, status: int = 400) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def age_on(birth: date | None, today: date) -> int | None:
    if not birth:
        return None
    return today.year - birth.year - ((today.month, today.day) < (birth.month, birth.day))


def person_dict(p: Person) -> dict[str, Any]:
    return {"id": p.id, "name": p.full_name, "relation": p.relation, "status_category": p.status_category,
            "age": age_on(p.birth_date, clock.now().date())}


def local_due(day: str, hhmm: str | None, tz: str) -> datetime:
    t = time.fromisoformat(hhmm) if hhmm else time(9, 0)
    return datetime.combine(date.fromisoformat(day), t, tzinfo=ZoneInfo(tz)).astimezone(ZoneInfo("UTC"))


def deadline_dict(d: Deadline, reminders: list[Any] | None = None) -> dict[str, Any]:
    return {
        "id": d.id, "case_id": d.case_id, "kind": d.kind, "title": d.title,
        "due_at": as_utc(d.due_at).isoformat() if d.due_at else None, "timezone": d.timezone, "place": d.place,
        "status": d.status, "source_document_id": d.source_document_id, "travel_plan": d.travel_plan,
        "rule": {"rule_id": d.rule_id, "version": d.rule_version, "source_url": d.source_url},
        # sorted here: SQL Server returns rows in no particular order unless asked
            "reminders": [reminder_dict(r) for r in sorted(reminders or [], key=lambda r: r.send_at)],
    }


def reminder_dict(r: Any) -> dict[str, Any]:
    return {"id": r.id, "deadline_id": r.deadline_id, "offset": r.offset, "channel": r.channel,
            "send_at": as_utc(r.send_at).isoformat(), "status": r.status, "consequence": r.consequence, "asks_plan": True}


def open_case(db: Session, household_id: str) -> Case | None:
    return db.scalar(select(Case).where(Case.household_id == household_id).order_by(Case.id))


def refresh_review(db: Session, case: Case) -> ReviewItem:
    """Recompute the case's open review item from its live deadlines and evidence."""
    now = clock.now()
    upcoming = db.scalars(select(Deadline).where(Deadline.case_id == case.id, Deadline.status.in_(["confirmed", "needs_check"]),
                                                 Deadline.due_at.is_not(None))).all()
    future = sorted(as_utc(d.due_at) for d in upcoming if d.due_at and as_utc(d.due_at) >= now)
    days = risk.days_until(future[0], now) if future else None
    score, factors = risk.score(days_to_deadline=days, detained=case.detained, missing_evidence=case.missing_evidence or [],
                                language=case.language)
    item = db.scalar(select(ReviewItem).where(ReviewItem.case_id == case.id, ReviewItem.kind == "case_review",
                                              ReviewItem.status == "open"))
    if not item:
        item = ReviewItem(case_id=case.id, kind="case_review")
        db.add(item)
    item.score, item.factors = score, factors
    db.commit()
    return item


def household_tz(db: Session, household_id: str) -> str:
    hh = db.get(Household, household_id)
    return hh.timezone if hh else "America/New_York"
