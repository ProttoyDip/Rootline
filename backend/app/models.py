"""Core tables (ARCHITECTURE.md, Data model). Personal fields marked `_enc` hold ciphertext.

No ON DELETE cascades: SQL Server rejects overlapping ones. features/vault.py delete_me removes rows in order.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    UniqueConstraint,
)

# Unicode types on purpose: SQL Server's plain VARCHAR turns Bangla and Arabic into question marks.
from sqlalchemy import Unicode as String
from sqlalchemy import UnicodeText as Text
from sqlalchemy.orm import Mapped, mapped_column

from app.clock import clock
from app.db import Base


def new_id() -> str:
    return uuid.uuid4().hex[:16]


def now() -> datetime:
    return clock.now()


ROLES = ("immigrant", "trusted_contact", "caseworker", "accredited_rep", "attorney", "recruiter", "admin")
LOCALES = ("en", "es", "bn", "ht", "ar")


class Org(Base):
    __tablename__ = "org"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(20))  # legal_clinic | employer


class Household(Base):
    __tablename__ = "household"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200))
    state: Mapped[str] = mapped_column(String(2), default="NY")
    timezone: Mapped[str] = mapped_column(String(64), default="America/New_York")
    consent_recruiter: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_permit_share: Mapped[bool] = mapped_column(Boolean, default=False)
    employer_org_id: Mapped[str | None] = mapped_column(ForeignKey("org.id"), nullable=True)


class Person(Base):
    __tablename__ = "person"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    relation: Mapped[str] = mapped_column(String(20))  # self | spouse | child
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status_category: Mapped[str] = mapped_column(String(40))  # asylum_pending | us_citizen | ...
    a_number_enc: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)


class User(Base):
    __tablename__ = "user_account"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20))
    locale: Mapped[str] = mapped_column(String(2), default="en")
    household_id: Mapped[str | None] = mapped_column(ForeignKey("household.id"), nullable=True)
    org_id: Mapped[str | None] = mapped_column(ForeignKey("org.id"), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)


class AuthSession(Base):
    __tablename__ = "auth_session"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("user_account.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)


class PasswordReset(Base):
    __tablename__ = "password_reset"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("user_account.id"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used: Mapped[bool] = mapped_column(Boolean, default=False)


class Case(Base):
    __tablename__ = "legal_case"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("org.id"))
    kind: Mapped[str] = mapped_column(String(40))
    stage: Mapped[str] = mapped_column(String(40), default="open")
    client_label: Mapped[str] = mapped_column(String(200))
    language: Mapped[str] = mapped_column(String(2), default="en")
    detained: Mapped[bool] = mapped_column(Boolean, default=False)
    missing_evidence: Mapped[list[str]] = mapped_column(JSON, default=list)


class CaseAssignment(Base):
    __tablename__ = "case_assignment"
    case_id: Mapped[str] = mapped_column(ForeignKey("legal_case.id"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("user_account.id"), primary_key=True)


class Document(Base):
    __tablename__ = "document"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    person_id: Mapped[str | None] = mapped_column(ForeignKey("person.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(40))
    filename: Mapped[str] = mapped_column(String(200))
    mime: Mapped[str] = mapped_column(String(80))
    blob_enc: Mapped[bytes] = mapped_column(LargeBinary)
    content_hash: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(20), default="stored")
    fields: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    read_mode: Mapped[str | None] = mapped_column(String(20), nullable=True)  # regex | ai | fixture | manual
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    uploaded_by: Mapped[str] = mapped_column(String(32))


class Deadline(Base):
    __tablename__ = "deadline"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    case_id: Mapped[str | None] = mapped_column(ForeignKey("legal_case.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(200))
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    timezone: Mapped[str] = mapped_column(String(64), default="America/New_York")
    place: Mapped[str | None] = mapped_column(String(200), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="needs_check")
    # C1.2: never without a rule and a source
    rule_id: Mapped[str] = mapped_column(String(80), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(20), nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    source_document_id: Mapped[str | None] = mapped_column(ForeignKey("document.id"), nullable=True)
    travel_plan: Mapped[str | None] = mapped_column(Text, nullable=True)
    superseded_by: Mapped[str | None] = mapped_column(String(32), nullable=True)


class Reminder(Base):
    __tablename__ = "reminder"
    __table_args__ = (UniqueConstraint("deadline_id", "offset", name="uq_reminder_offset"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    deadline_id: Mapped[str] = mapped_column(ForeignKey("deadline.id"), index=True)
    offset: Mapped[str] = mapped_column(String(20))  # 7d | 2d | morning_of
    channel: Mapped[str] = mapped_column(String(20))
    send_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    consequence: Mapped[str] = mapped_column(Text)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class OutboxMessage(Base):
    """Every message the notifier sends or simulates. Simulator messages kept 30 days."""

    __tablename__ = "outbox"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str | None] = mapped_column(ForeignKey("household.id"), nullable=True, index=True)
    channel: Mapped[str] = mapped_column(String(20))
    recipient: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(String(30))
    ref: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="queued")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    discreet: Mapped[bool] = mapped_column(Boolean, default=False)


class ReviewItem(Base):
    __tablename__ = "review_item"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    case_id: Mapped[str] = mapped_column(ForeignKey("legal_case.id"), index=True)
    kind: Mapped[str] = mapped_column(String(40))
    score: Mapped[int] = mapped_column(Integer, default=0)
    factors: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(20), default="open")
    decided_by: Mapped[str | None] = mapped_column(String(32), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)  # the question text for kind="question"


class Share(Base):
    __tablename__ = "share"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    grantee_user_id: Mapped[str] = mapped_column(ForeignKey("user_account.id"), index=True)
    scope: Mapped[str] = mapped_column(String(30))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    actor_id: Mapped[str] = mapped_column(String(32), index=True)
    actor_role: Mapped[str] = mapped_column(String(20))
    action: Mapped[str] = mapped_column(String(60))
    subject: Mapped[str] = mapped_column(String(120), index=True)
    household_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    reason: Mapped[str] = mapped_column(String(200))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RuleChange(Base):
    __tablename__ = "rule_change"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    rule_file: Mapped[str] = mapped_column(String(60))
    rule_key: Mapped[str] = mapped_column(String(120))
    proposed_row: Mapped[dict[str, Any]] = mapped_column(JSON)
    summary: Mapped[str] = mapped_column(Text)
    source_url: Mapped[str] = mapped_column(String(500))
    affected_case_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    approved_by: Mapped[str | None] = mapped_column(String(32), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    proposed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    summary_mode: Mapped[str] = mapped_column(String(20), default="extract")


class RuleOverride(Base):
    """An approved rule_change becomes a live row here, layered over rules/*.yaml."""

    __tablename__ = "rule_override"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    rule_file: Mapped[str] = mapped_column(String(60))
    rule_key: Mapped[str] = mapped_column(String(120))
    row: Mapped[dict[str, Any]] = mapped_column(JSON)
    approved_by: Mapped[str] = mapped_column(String(32))
    approved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class EmergencyEvent(Base):
    __tablename__ = "emergency_event"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    client_id: Mapped[str] = mapped_column(String(64), unique=True)
    kind: Mapped[str] = mapped_column(String(20))  # emergency | encounter
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    status: Mapped[str] = mapped_column(String(20), default="queued")
    location: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)


class LocatorCheck(Base):
    __tablename__ = "locator_check"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    checked_by: Mapped[str] = mapped_column(String(32))
    result: Mapped[str] = mapped_column(String(20))
    facility: Mapped[str | None] = mapped_column(String(200), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    changed: Mapped[bool] = mapped_column(Boolean, default=False)


class Translation(Base):
    __tablename__ = "translation"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    source_locale: Mapped[str] = mapped_column(String(5))
    target_locale: Mapped[str] = mapped_column(String(5))
    source_text: Mapped[str] = mapped_column(Text)
    translated_text: Mapped[str] = mapped_column(Text)
    back_translation: Mapped[str] = mapped_column(Text)
    flags: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(20), default="draft")
    signed_by: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mode: Mapped[str] = mapped_column(String(20), default="ai")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class EvidenceEntry(Base):
    __tablename__ = "evidence_entry"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    occurred_on: Mapped[date] = mapped_column(Date)
    note_enc: Mapped[bytes] = mapped_column(LargeBinary)
    logged_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ScreenerResult(Base):
    __tablename__ = "screener_result"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    answers_enc: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class PlanItem(Base):
    __tablename__ = "plan_item"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    key: Mapped[str] = mapped_column(String(60))
    done: Mapped[bool] = mapped_column(Boolean, default=False)
    value: Mapped[str | None] = mapped_column(Text, nullable=True)


class Absence(Base):
    __tablename__ = "absence"
    __table_args__ = (UniqueConstraint("person_id", "day", name="uq_absence_day"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    person_id: Mapped[str] = mapped_column(ForeignKey("person.id"))
    day: Mapped[date] = mapped_column(Date)


class JobListing(Base):
    __tablename__ = "job_listing"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    org_id: Mapped[str] = mapped_column(ForeignKey("org.id"))
    title: Mapped[str] = mapped_column(String(200))
    field: Mapped[str] = mapped_column(String(60))
    state: Mapped[str] = mapped_column(String(2))
    needs_license: Mapped[bool] = mapped_column(Boolean, default=False)


class Credential(Base):
    __tablename__ = "credential"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    person_id: Mapped[str | None] = mapped_column(ForeignKey("person.id"), nullable=True)
    field: Mapped[str] = mapped_column(String(60))
    degree: Mapped[str] = mapped_column(String(60))
    country: Mapped[str] = mapped_column(String(60))
    goal: Mapped[str] = mapped_column(String(60))


class PayEntry(Base):
    __tablename__ = "pay_entry"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    week_of: Mapped[date] = mapped_column(Date)
    hours: Mapped[float] = mapped_column(Float)
    paid_usd: Mapped[float] = mapped_column(Float)


class CoachSession(Base):
    __tablename__ = "coach_session"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    mode: Mapped[str] = mapped_column(String(30))
    question_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    asked: Mapped[int] = mapped_column(Integer, default=0)
    correct: Mapped[int] = mapped_column(Integer, default=0)
    wrong: Mapped[int] = mapped_column(Integer, default=0)
    finished: Mapped[bool] = mapped_column(Boolean, default=False)
    outcome: Mapped[str | None] = mapped_column(String(10), nullable=True)


class ChatMessage(Base):
    """The help chat. `seq` keeps the order: SQL Server returns rows in none unless asked."""

    __tablename__ = "chat_message"
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"), index=True)
    sender: Mapped[str] = mapped_column(String(10))  # family | bot | rep
    author_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    kind: Mapped[str] = mapped_column(String(12))  # message | answer | routed | unsure | no_rep | refused | emergency
    text: Mapped[str] = mapped_column(Text)
    sources: Mapped[list[dict[str, str]]] = mapped_column(JSON, default=list)
    to_rep: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Employment(Base):
    __tablename__ = "employment"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    org_id: Mapped[str] = mapped_column(ForeignKey("org.id"))
    household_id: Mapped[str] = mapped_column(ForeignKey("household.id"))
    person_label: Mapped[str] = mapped_column(String(200))
    permit_category: Mapped[str] = mapped_column(String(10))
    permit_expires: Mapped[date] = mapped_column(Date)
