"""REMIND: scheduler + notifier.

Channels: email (real when SMTP_USER and SMTP_PASSWORD are set), and a simulator for SMS, WhatsApp
and voice. Every message is recorded in the outbox: "sent" only when it really left, else
"simulated" or "failed". Every reminder says what happens if it's missed and asks for a plan.
Sends are idempotent: a row moves scheduled -> sending -> sent in one transaction, and
(deadline, offset) is unique.
"""
from __future__ import annotations

import logging
import smtplib
import ssl
from datetime import datetime
from email.message import EmailMessage
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.clock import as_utc, clock
from app.config import settings
from app.engines.remind import email_html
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
    # the clock time at the court, never the stored UTC
    zone = ZoneInfo(deadline.timezone or "America/New_York")
    when = as_utc(deadline.due_at).astimezone(zone).strftime("%Y-%m-%d %H:%M") if deadline.due_at else ""
    return f"Rootline: {lead}: {deadline.title}\n{when}\n{compute.consequence(deadline.kind, locale)}\n" \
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


# names that can never receive mail (RFC 2606): the demo accounts live here
NO_MAIL = (".test", ".example", ".invalid", "@example.com", "@example.org", "@example.net")


def mail_ready() -> bool:
    return bool(settings.smtp_user and settings.smtp_password)


def _email(recipient: str, body: str, discreet: bool, kind: str = "update", locale: str = "en") -> str:
    """Send one message. Returns the outbox status; never raises."""
    if not mail_ready() or recipient.lower().endswith(NO_MAIL):
        return "simulated"
    try:
        message = EmailMessage()
        message["From"] = settings.smtp_from or settings.smtp_user
        message["To"] = recipient
        message["Subject"] = "A message for you" if discreet else f"Rootline: {email_html.heading(kind, locale)}"
        message.set_content(body)
        if not discreet:  # a discreet message stays plain: no name or colours to recognise over a shoulder
            message.add_alternative(email_html.render(body, kind, locale), subtype="html")
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls(context=ssl.create_default_context())
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(message)
        return "sent"
    except (OSError, smtplib.SMTPException, ValueError) as error:
        log.warning("email not sent: %s", type(error).__name__)  # the error text can hold addresses
        return "failed"


def send(db: Session, *, channel: str, recipient: str, body: str, kind: str, ref: str | None,
         household_id: str | None, discreet: bool = False, locale: str = "en") -> OutboxMessage:
    if channel == "email":
        status = _email(recipient, body, discreet, kind, locale)
    else:
        status = "sent" if channel == "in_app" else "simulated"
    if kind == "password_reset" and status == "sent":
        body = "(reset link sent by email)"  # a working link must not sit in the database
    msg = OutboxMessage(channel=channel, recipient=recipient, body=body, kind=kind, ref=ref, household_id=household_id,
                        discreet=discreet, status=status, sent_at=None if status == "failed" else clock.now())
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
            address = owner.email if r.channel == "email" else owner.phone or owner.email
            msg = send(db, channel=r.channel, recipient=address, body=reminder_body(d, r.offset, owner.locale),
                       kind="reminder", ref=r.id, household_id=d.household_id, locale=owner.locale)
            if msg.status == "failed":  # mail server down: try again next tick
                r.status = "scheduled"
                failed += 1
                continue
            r.status, r.sent_at = "sent", now
            sent += 1
        except Exception:  # noqa: BLE001 - provider down: retry next tick, never silent
            log.exception("reminder %s failed", r.id)
            r.status = "scheduled"
            failed += 1
    db.commit()
    return {"sent": sent, "failed": failed}


def deliver_emergency(db: Session, event: EmergencyEvent, recipients: list[dict[str, Any]], body: str) -> None:
    results = [send(db, channel=rcp["channel"], recipient=rcp["address"], body=body, kind=f"{event.kind}_alert",
                    ref=event.id, household_id=event.household_id).status for rcp in recipients]
    event.status = "delivered" if any(status != "failed" for status in results) else "failed"
    db.commit()
