"""Documents (READ) and Never Miss a Date (READ + RULE + REMIND)."""
from __future__ import annotations

import hashlib
from typing import Any

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.deps import STAFF, household_for, not_found, require
from app.clock import as_utc, clock
from app.config import settings
from app.db import get_db
from app.engines.read.reader import ALLOWED_MIMES, read_document, sniff_mime
from app.engines.read.schemas import ExtractedField
from app.engines.remind import notifier
from app.engines.rule import compute, engine
from app.features.common import (
    bad_request,
    deadline_dict,
    household_tz,
    local_due,
    open_case,
    refresh_review,
)
from app.models import Deadline, Document, Reminder, User
from app.vault.crypto import encrypt

router = APIRouter()
DOC_ROLES = ("immigrant", *STAFF)
DL_ROLES = ("immigrant", "trusted_contact", *STAFF)
KINDS = {"court_notice", "uscis_notice", "passport", "work_permit", "birth_certificate", "diploma", "transcript",
         "pay_stub", "other"}


def doc_dict(d: Document) -> dict[str, Any]:
    return {"id": d.id, "kind": d.kind, "person_id": d.person_id, "filename": d.filename, "status": d.status,
            "fields": d.fields or [], "read_mode": d.read_mode, "created_at": as_utc(d.created_at).isoformat()}


def _doc(db: Session, user: User, doc_id: str) -> Document:
    d = db.get(Document, doc_id)
    if not d:
        raise not_found("document")
    household_for(db, user, d.household_id, reason="document review")
    return d


@router.get("/documents")
def list_documents(household_id: str | None = None, db: Session = Depends(get_db),
                   user: User = Depends(require(*DOC_ROLES))) -> list[dict[str, Any]]:
    hh = household_for(db, user, household_id, reason="document list")
    docs = db.scalars(select(Document).where(Document.household_id == hh.id).order_by(Document.created_at.desc())).all()
    return [doc_dict(d) for d in docs]


@router.post("/documents", status_code=201)
async def upload(file: UploadFile = File(...), kind: str = Form(...), person_id: str | None = Form(None),
                 household_id: str | None = Form(None), db: Session = Depends(get_db),
                 user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    if kind not in KINDS:
        raise bad_request("bad_kind", "Choose what kind of document this is.", 422)
    hh = household_for(db, user, household_id, reason="document upload")
    data = await file.read(settings.upload_max_bytes + 1)
    if len(data) > settings.upload_max_bytes:
        raise bad_request("too_large", "This file is bigger than 10 MB. Take a smaller photo or split the PDF.", 413)
    mime = sniff_mime(data)
    if mime not in ALLOWED_MIMES:
        raise bad_request("bad_type", "We can read photos (JPG, PNG, WebP) and PDFs. This file is something else.", 415)
    content_hash = hashlib.sha256(data).hexdigest()
    dup = db.scalar(select(Document).where(Document.household_id == hh.id, Document.content_hash == content_hash))
    if dup:
        out = doc_dict(dup)
        out["duplicate_of"] = dup.id
        return out
    d = Document(household_id=hh.id, person_id=person_id, kind=kind, filename=(file.filename or "upload")[:200],
                 mime=mime, blob_enc=encrypt(data), content_hash=content_hash, uploaded_by=user.id)
    db.add(d)
    db.commit()
    return doc_dict(d)


@router.get("/documents/{document_id}")
def get_document(document_id: str, db: Session = Depends(get_db), user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    return doc_dict(_doc(db, user, document_id))


def _field_map(d: Document) -> dict[str, dict[str, Any]]:
    return {f["name"]: f for f in (d.fields or [])}


def sync_deadline_from_notice(db: Session, d: Document, owner_locale: str, notice_kind: str | None = None) -> Deadline | None:
    """Create or update the deadline a notice implies. Reminders only once every needed field is confirmed."""
    if d.kind not in {"court_notice", "uscis_notice"}:
        return None
    f = _field_map(d)
    date_f, time_f = f.get("hearing_date") or {}, f.get("hearing_time") or {}
    if not date_f.get("value") and not date_f.get("needs_check"):
        return None
    rule = engine.get("deadlines", "hearing_reminders")
    if isinstance(rule, engine.StaleRule):
        return None  # C1.2: no deadline without a live rule
    kind = "biometrics" if (notice_kind or "").startswith("biometric") else "hearing"
    tz = household_tz(db, d.household_id)
    existing = db.scalar(select(Deadline).where(Deadline.source_document_id == d.id))
    dl = existing or Deadline(household_id=d.household_id, kind=kind, rule_id=rule.ref.rule_id,
                              rule_version=rule.ref.version, source_url=rule.ref.source_url, source_document_id=d.id,
                              timezone=tz)
    case = open_case(db, d.household_id)
    dl.case_id = case.id if case else None
    dl.title = "Court hearing" if kind == "hearing" else "Fingerprint appointment"
    dl.place = (f.get("court") or {}).get("value")
    dl.due_at = local_due(date_f["value"], time_f.get("value"), tz) if date_f.get("value") else None
    ready = bool(date_f.get("value")) and not date_f.get("needs_check") and not time_f.get("needs_check", True)
    dl.status = "confirmed" if ready else "needs_check"
    if not existing:
        db.add(dl)
    db.commit()
    if dl.status == "confirmed":
        notifier.schedule_reminders(db, dl, owner_locale)
    if case:
        refresh_review(db, case)
    return dl


def _owner_locale(db: Session, household_id: str) -> str:
    owner = db.scalar(select(User).where(User.household_id == household_id, User.role == "immigrant"))
    return owner.locale if owner else "en"


@router.post("/documents/{document_id}/read")
def read(document_id: str, db: Session = Depends(get_db), user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    from app.vault.crypto import decrypt

    d = _doc(db, user, document_id)
    res = read_document(decrypt(d.blob_enc), d.mime, d.kind)
    d.fields = [f.model_dump() for f in res.fields]
    d.read_mode = res.mode
    d.status = "failed" if res.mode == "manual" else ("needs_check" if any(f.needs_check and f.value for f in res.fields)
                                                      or any(f.needs_check for f in res.fields if f.name == "hearing_date")
                                                      else "read")
    db.commit()
    out = doc_dict(d)
    out["message"] = res.message
    out["notice_kind"] = res.notice_kind
    dl = sync_deadline_from_notice(db, d, _owner_locale(db, d.household_id), res.notice_kind)
    if dl:
        rem = db.scalars(select(Reminder).where(Reminder.deadline_id == dl.id)).all()
        out["deadline"] = deadline_dict(dl, list(rem))
    return out


class FieldIn(BaseModel):
    value: str


@router.put("/documents/{document_id}/fields/{field}")
def confirm_field(document_id: str, field: str, body: FieldIn, db: Session = Depends(get_db),
                  user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    d = _doc(db, user, document_id)
    fields = list(d.fields or [])
    new = ExtractedField(name=field, value=body.value.strip(), confidence=1.0, needs_check=False,
                         reason=None, source_span=None, confirmed_by=user.id).model_dump()
    fields = [f for f in fields if f["name"] != field] + [new]
    d.fields = fields
    if not any(f.get("needs_check") and f.get("value") for f in fields):
        d.status = "read"
    db.commit()
    dl = sync_deadline_from_notice(db, d, _owner_locale(db, d.household_id))
    out = doc_dict(d)
    if dl:
        out["deadline"] = deadline_dict(dl, list(db.scalars(select(Reminder).where(Reminder.deadline_id == dl.id))))
    return out


@router.get("/deadlines")
def list_deadlines(household_id: str | None = None, db: Session = Depends(get_db),
                   user: User = Depends(require(*DL_ROLES))) -> list[dict[str, Any]]:
    hh = household_for(db, user, household_id, scope="family_plan" if user.role == "trusted_contact" else None,
                       reason="deadline list")
    dls = db.scalars(select(Deadline).where(Deadline.household_id == hh.id, Deadline.status != "superseded")).all()
    dls = sorted(dls, key=lambda x: (x.due_at is None, as_utc(x.due_at) if x.due_at else clock.now()))
    out = []
    for dl in dls:
        rem = db.scalars(select(Reminder).where(Reminder.deadline_id == dl.id).order_by(Reminder.send_at)).all()
        out.append(deadline_dict(dl, list(rem)))
    return out


class ConfirmIn(BaseModel):
    due_at: str | None = None
    travel_plan: str | None = None


@router.post("/deadlines/{deadline_id}/confirm")
def confirm_deadline(deadline_id: str, body: ConfirmIn, db: Session = Depends(get_db),
                     user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    from datetime import datetime

    dl = db.get(Deadline, deadline_id)
    if not dl:
        raise not_found("deadline")
    household_for(db, user, dl.household_id, reason="deadline confirm")
    if body.due_at:
        new_due = datetime.fromisoformat(body.due_at.replace("Z", "+00:00"))
        if dl.due_at and as_utc(dl.due_at) != new_due and dl.status == "confirmed":
            notifier.cancel_reminders(db, dl.id)
            db.query(Reminder).filter(Reminder.deadline_id == dl.id, Reminder.status == "cancelled").delete()
        dl.due_at = new_due
    if not dl.due_at:
        raise bad_request("no_date", "Type the date from your notice first.", 422)
    if body.travel_plan is not None:
        dl.travel_plan = body.travel_plan[:500]
    dl.status = "confirmed"
    db.commit()
    notifier.schedule_reminders(db, dl, _owner_locale(db, dl.household_id))
    if dl.case_id:
        from app.models import Case

        case = db.get(Case, dl.case_id)
        if case:
            refresh_review(db, case)
    return deadline_dict(dl, list(db.scalars(select(Reminder).where(Reminder.deadline_id == dl.id))))


@router.get("/reminders")
def list_reminders(db: Session = Depends(get_db), user: User = Depends(require(*DOC_ROLES))) -> list[dict[str, Any]]:
    from app.features.common import reminder_dict

    hh = household_for(db, user, None if user.role == "immigrant" else None, reason="reminders") \
        if user.role == "immigrant" else None
    q = select(Reminder).join(Deadline, Deadline.id == Reminder.deadline_id)
    if hh:
        q = q.where(Deadline.household_id == hh.id)
    else:
        from app.auth.deps import staff_households

        q = q.where(Deadline.household_id.in_(staff_households(db, user)))
    return [reminder_dict(r) for r in db.scalars(q.order_by(Reminder.send_at))]


class AddressIn(BaseModel):
    address: str
    moved_on: str | None = None


@router.post("/address-change")
def address_change(body: AddressIn, db: Session = Depends(get_db), user: User = Depends(require(*DOC_ROLES))) -> dict[str, Any]:
    from datetime import date

    moved = date.fromisoformat(body.moved_on) if body.moved_on else clock.now().date()
    out = compute.address_change_checklist(moved)
    out["title"] = "Tell the court and USCIS you moved"
    return out
