"""REMIND: scheduler + notifier.

Channels: console, email (dev mailbox = the outbox table), and a simulator for SMS, WhatsApp and voice
that records exactly what would be sent. Every reminder says what happens if it's missed and asks for a plan.
Sends are idempotent: a row moves scheduled -> sending -> sent in one transaction, and (deadline, offset) is unique.
"""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.clock import clock
from app.config import settings
from app.engines.rule import compute
from app.models import Deadline, EmergencyEvent, OutboxMessage, Reminder, User

log = logging.getLogger(__name__)

PLAN_QUESTION = {
    "en": "How will you get there? Reply or open Rootline to plan your trip.",
    "es": "¿Cómo va a llegar? Responda o abra Rootline para planear su viaje.",
    "bn": "আপনি কীভাবে সেখানে যাবেন? উত্তর দিন বা Rootline খুলে যাত্রার পরিকল্পনা করুন।",
    "ht": "Kijan w ap rive la? Reponn oswa louvri Rootline pou planifye vwayaj ou.",
    "ar": "كيف ستصل إلى هناك؟ رد أو افتح Rootline لتخطط لطريقك.",
}

OFFSET_LEAD = {
    "en": {"7d": "In 7 days", "2d": "In 2 days", "morning_of": "Today"},
    "es": {"7d": "En 7 días", "2d": "En 2 días", "morning_of": "Hoy"},
    "bn": {"7d": "৭ দিন পরে", "2d": "২ দিন পরে", "morning_of": "আজ"},
    "ht": {"7d": "Nan 7 jou", "2d": "Nan 2 jou", "morning_of": "Jodi a"},
    "ar": {"7d": "بعد ٧ أيام", "2d": "بعد يومين", "morning_of": "اليوم"},
}


def default_channel() -> str:
    return {"console": "console", "email": "email"}.get(settings.notifier, "sms_sim")


def reminder_body(deadline: Deadline, offset: str, locale: str) -> str:
    lead = OFFSET_LEAD.get(locale, OFFSET_LEAD["en"])[offset]
    when = deadline.due_at.isoformat(timespec="minutes") if deadline.due_at else ""
    return f"Rootline: {lead}: {deadline.title} ({when}). {compute.consequence(deadline.kind, locale)} " \
           f"{PLAN_QUESTION.get(locale, PLAN_QUESTION['en'])}"


def schedule_reminders(db: Session, deadline: Deadline, locale: str, now: datetime | None = None) -> list[Reminder]:
    """Only a confirmed deadline with a rule and a source gets reminders."""
    if deadline.status != "confirmed" or not deadline.due_at or not deadline.rule_id or not deadline.source_url:
        return []
    now = now or clock.now()
    planned, _ = compute.reminder_schedule(deadline.due_at, deadline.timezone, now)
    existing = {r.offset for r in db.scalars(select(Reminder).where(Reminder.deadline_id == deadline.id))}
    out = []
    for p in planned:
        if p.offset in existing:
            continue
        r = Reminder(deadline_id=deadline.id, offset=p.offset, channel=default_channel(), send_at=p.send_at,
                     consequence=compute.consequence(deadline.kind, locale))
        db.add(r)
        out.append(r)
    db.commit()
    return out


def cancel_reminders(db: Session, deadline_id: str) -> None:
    db.execute(update(Reminder).where(Reminder.deadline_id == deadline_id, Reminder.status == "scheduled")
               .values(status="cancelled"))
    db.commit()


def send(db: Session, *, channel: str, recipient: str, body: str, kind: str, ref: str | None,
         household_id: str | None, discreet: bool = False) -> OutboxMessage:
    msg = OutboxMessage(channel=channel, recipient=recipient, body=body, kind=kind, ref=ref,
                        household_id=household_id, discreet=discreet, status="sent", sent_at=clock.now())
    if channel == "console":
        log.info("notify %s -> %s (%s)", kind, channel, ref)
    db.add(msg)
    return msg


def tick(db: Session, now: datetime | None = None) -> dict[str, int]:
    """Send everything due. Safe to call twice: rows are claimed before sending."""
    now = now or clock.now()
    sent = failed = 0
    due = db.scalars(select(Reminder).where(Reminder.status == "scheduled", Reminder.send_at <= now)).all()
    for r in due:
        res = db.execute(update(Reminder).where(Reminder.id == r.id, Reminder.status == "scheduled")
                         .values(status="sending"))
        claimed = getattr(res, "rowcount", 0)
        if not claimed:
            continue
        d = db.get(Deadline, r.deadline_id)
        owner = db.scalar(select(User).where(User.household_id == d.household_id, User.role == "immigrant")) if d else None
        if not d or not owner or d.status != "confirmed":
            r.status = "cancelled"
            continue
        try:
            send(db, channel=r.channel, recipient=owner.phone or owner.email,
                 body=reminder_body(d, r.offset, owner.locale), kind="reminder", ref=r.id, household_id=d.household_id)
            r.status, r.sent_at = "sent", now
            sent += 1
        except Exception:  # noqa: BLE001 - provider down: retry next tick, never silent
            log.exception("reminder %s failed", r.id)
            r.status = "scheduled"
            failed += 1
    db.commit()
    return {"sent": sent, "failed": failed}


def deliver_emergency(db: Session, event: EmergencyEvent, recipients: list[dict[str, Any]], body: str) -> None:
    for rcp in recipients:
        send(db, channel=rcp["channel"], recipient=rcp["address"], body=body, kind=f"{event.kind}_alert",
             ref=event.id, household_id=event.household_id)
    event.status = "delivered" if recipients else "failed"
    db.commit()
