"""Auth, Privacy Vault (export, delete, quick-hide, what-we-know, shares) and system routes."""
from __future__ import annotations

import base64
import secrets
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Header, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.ai.client import ai
from app.auth.deps import current_user, not_found, require
from app.auth.security import COOKIE, end_session, start_session, verify_password
from app.clock import as_utc, clock
from app.config import settings
from app.db import get_db
from app.engines.remind import notifier
from app.features.common import bad_request
from app.models import (
    ChatMessage,
    AuditLog,
    CoachSession,
    Credential,
    Deadline,
    Document,
    EmergencyEvent,
    EvidenceEntry,
    Household,
    LocatorCheck,
    OutboxMessage,
    PayEntry,
    Person,
    PlanItem,
    Reminder,
    ScreenerResult,
    Share,
    Translation,
    User,
)
from app.search.tavily import search
from app.vault.crypto import decrypt, decrypt_str, mask_a_number

router = APIRouter()
_failed_logins: dict[str, list[float]] = {}


def me_dict(u: User) -> dict[str, Any]:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "locale": u.locale,
            "household_id": u.household_id, "org_id": u.org_id}


class LoginIn(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(min_length=1, max_length=200)


@router.post("/auth/login")
def login(body: LoginIn, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    now = clock.now().timestamp()
    recent = [t for t in _failed_logins.get(body.email.lower(), []) if now - t < 900]
    if len(recent) >= 5:
        raise bad_request("rate_limited", "Too many tries. Wait 15 minutes and try again.", 429)
    user = db.scalar(select(User).where(User.email == body.email.lower().strip()))
    if not user or not verify_password(body.password, user.password_hash):
        _failed_logins[body.email.lower()] = [*recent, now]
        raise bad_request("bad_login", "That email and password don't match.", 401)
    token = start_session(db, user)
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax", secure=settings.env == "production",
                        max_age=settings.session_days * 86400, path="/")
    return me_dict(user)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=5, max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=200)
    locale: str = Field(default="en", pattern="^(en|es|bn|ht|ar)$")


@router.post("/auth/register", status_code=201)
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Self sign-up is for families only. Legal teams and employers are added by their organisation."""
    from app.auth.security import hash_password
    from app.models import Person

    email = body.email.lower().strip()
    if db.scalar(select(User).where(User.email == email)):
        raise bad_request("email_taken", "An account with this email already exists. Sign in, or reset your password.", 409)
    hh = Household(name=f"{body.name.split()[-1]} household")
    db.add(hh)
    db.flush()
    db.add(Person(household_id=hh.id, full_name=body.name.strip(), relation="self", status_category="other"))
    user = User(email=email, name=body.name.strip(), role="immigrant", locale=body.locale, household_id=hh.id,
                password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    response.set_cookie(COOKIE, start_session(db, user), httponly=True, samesite="lax", secure=settings.env == "production",
                        max_age=settings.session_days * 86400, path="/")
    return me_dict(user)


class ForgotIn(BaseModel):
    email: str = Field(max_length=200)


RESET_MINUTES = 30
RESET_TEXT = {
    "en": ("Use this link to choose a new password.",
           "The link works for {minutes} minutes. If you did not ask for this, ignore this message."),
    "es": ("Use este enlace para elegir una contraseña nueva.",
           "El enlace funciona durante {minutes} minutos. Si usted no lo pidió, ignore este mensaje."),
    "bn": ("নতুন পাসওয়ার্ড বেছে নিতে এই লিংকটি ব্যবহার করুন।",
           "লিংকটি {minutes} মিনিট কাজ করবে। আপনি এটি না চাইলে এই বার্তাটি উপেক্ষা করুন।"),
    "ht": ("Sèvi ak lyen sa a pou chwazi yon nouvo modpas.",
           "Lyen an bon pou {minutes} minit. Si se pa ou ki te mande sa, pa okipe mesaj sa a."),
    "ar": ("استخدم هذا الرابط لاختيار كلمة مرور جديدة.",
           "يعمل الرابط لمدة {minutes} دقيقة. إذا لم تطلب ذلك، تجاهل هذه الرسالة."),
}


def _mail_reset(email: str, user_id: str, household_id: str | None, body: str, locale: str) -> None:
    from app.db import SessionLocal

    with SessionLocal() as db:
        notifier.send(db, channel="email", recipient=email, kind="password_reset", ref=user_id,
                      household_id=household_id, body=body, locale=locale)
        db.commit()


@router.post("/auth/forgot", status_code=202)
def forgot(body: ForgotIn, background: BackgroundTasks, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Same answer whether or not the email exists, so accounts can't be discovered."""
    import hashlib
    from datetime import timedelta

    from app.models import PasswordReset

    user = db.scalar(select(User).where(User.email == body.email.lower().strip()))
    if user:
        token = secrets.token_urlsafe(32)
        db.add(PasswordReset(token_hash=hashlib.sha256(token.encode()).hexdigest(), user_id=user.id,
                             expires_at=clock.now() + timedelta(minutes=RESET_MINUTES)))
        db.commit()
        intro, note = RESET_TEXT.get(user.locale, RESET_TEXT["en"])
        background.add_task(_mail_reset, user.email, user.id, user.household_id,
                            f"Rootline: {intro}\n{settings.web_origin}/{user.locale}/reset?token={token}\n"
                            f"{note.format(minutes=RESET_MINUTES)}", user.locale)
    return {"sent": True, "message": "If that email has an account, we sent a link to reset the password."}


class ResetIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str = Field(min_length=10, max_length=200)


@router.post("/auth/reset")
def reset(body: ResetIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    import hashlib

    from app.auth.security import hash_password
    from app.models import PasswordReset

    bad = bad_request("bad_token", "This reset link is not valid any more. Ask for a new one.", 400)
    row = db.scalar(select(PasswordReset).where(PasswordReset.token_hash == hashlib.sha256(body.token.encode()).hexdigest()))
    if not row or row.used or as_utc(row.expires_at) <= clock.now():
        raise bad
    user = db.get(User, row.user_id)
    if not user:
        raise bad
    user.password_hash = hash_password(body.password)
    row.used = True
    db.commit()
    end_session(db, None, user.id, everywhere=True)  # sign out every old session
    return {"reset": True}


@router.post("/auth/logout", status_code=204)
def logout(response: Response, all: bool = False, db: Session = Depends(get_db),
           rl_session: str | None = Cookie(default=None), user: User = Depends(current_user)) -> Response:
    end_session(db, rl_session, user.id, everywhere=all)
    response.delete_cookie(COOKIE, path="/")
    response.status_code = 204
    return response


@router.get("/me")
def me(db: Session = Depends(get_db), user: User = Depends(current_user)) -> dict[str, Any]:
    from app.features.common import open_case

    case = open_case(db, user.household_id) if user.household_id else None
    return {**me_dict(user), "case_id": case.id if case else None}


class LocaleIn(BaseModel):
    locale: str = Field(pattern="^(en|es|bn|ht|ar)$")


@router.put("/me/locale")
def set_locale(body: LocaleIn, db: Session = Depends(get_db), user: User = Depends(current_user)) -> dict[str, Any]:
    user.locale = body.locale
    db.commit()
    return me_dict(user)


@router.get("/me/data")
def my_data(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hid = user.household_id
    shares = db.scalars(select(Share).where(Share.household_id == hid)).all()
    by_scope: dict[str, list[str]] = {}
    for s in shares:
        g = db.get(User, s.grantee_user_id)
        by_scope.setdefault(s.scope, []).append(f"{g.name} ({g.role.replace('_', ' ')})" if g else "someone")
    people = db.scalars(select(Person).where(Person.household_id == hid)).all()
    docs = db.scalars(select(Document).where(Document.household_id == hid)).all()
    groups = [
        {"feature": "people", "items": [{"label": p.full_name, "kind": p.relation,
                                         "detail": mask_a_number(decrypt_str(p.a_number_enc)) if p.a_number_enc else None}
                                        for p in people], "shared_with": by_scope.get("profile", [])},
        {"feature": "documents", "items": [{"label": d.filename, "kind": d.kind, "created_at": as_utc(d.created_at).isoformat()}
                                           for d in docs], "shared_with": by_scope.get("documents", []) + ["your legal team (assigned case)"]},
        {"feature": "deadlines", "items": [{"label": d.title, "kind": d.status} for d in
                                           db.scalars(select(Deadline).where(Deadline.household_id == hid))],
         "shared_with": ["your legal team (assigned case)"]},
        {"feature": "family_plan", "items": [{"label": p.key, "kind": "done" if p.done else "open"} for p in
                                             db.scalars(select(PlanItem).where(PlanItem.household_id == hid))],
         "shared_with": by_scope.get("family_plan", [])},
        {"feature": "pay_log", "items": [{"label": e.week_of.isoformat(), "kind": "pay"} for e in
                                         db.scalars(select(PayEntry).where(PayEntry.household_id == hid))], "shared_with": []},
    ]
    audit = db.scalars(select(AuditLog).where(AuditLog.household_id == hid).order_by(AuditLog.at.desc()).limit(50)).all()
    names = {u.id: u.name for u in db.scalars(select(User).where(User.id.in_({a.actor_id for a in audit})))}
    return {"groups": groups,
            "audit": [{"actor": names.get(a.actor_id, "someone"), "role": a.actor_role, "action": a.action,
                       "subject": a.subject.split(":")[0], "reason": a.reason, "at": as_utc(a.at).isoformat()} for a in audit],
            "retention": {"documents": "until you delete them", "audit_log": "2 years", "simulated_messages": "30 days"}}


def _export(db: Session, hid: str) -> dict[str, Any]:
    def rows(model: Any) -> list[dict[str, Any]]:
        out = []
        for r in db.scalars(select(model).where(model.household_id == hid)):
            d = {}
            for c in r.__table__.columns:
                v = getattr(r, c.name)
                if c.name.endswith("_enc") and v is not None:
                    v = decrypt_str(v) if c.name != "blob_enc" else None
                    d[c.name.removesuffix("_enc")] = v
                    continue
                d[c.name] = v.isoformat() if hasattr(v, "isoformat") else v
            out.append(d)
        return out

    files = [{"filename": d.filename, "mime": d.mime, "base64": base64.b64encode(decrypt(d.blob_enc)).decode()}
             for d in db.scalars(select(Document).where(Document.household_id == hid))]
    hh = db.get(Household, hid)
    return {"exported_at": clock.now().isoformat(), "household": {"name": hh.name, "state": hh.state} if hh else None,
            "people": rows(Person), "documents": rows(Document), "deadlines": rows(Deadline), "plan": rows(PlanItem),
            "pay": rows(PayEntry), "translations": rows(Translation), "evidence": rows(EvidenceEntry),
            "emergencies": rows(EmergencyEvent), "locator_checks": rows(LocatorCheck), "chat": rows(ChatMessage), "files": files}


_export_offered: set[str] = set()


@router.post("/me/export", status_code=202)
def export(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    _export_offered.add(user.id)
    return {"export": _export(db, user.household_id or ""), "note": "Save this file somewhere safe. It contains your documents."}


class DeleteIn(BaseModel):
    confirm: str
    export_offered: bool


@router.delete("/me", status_code=204)
def delete_me(body: DeleteIn, response: Response, db: Session = Depends(get_db),
              user: User = Depends(require("immigrant"))) -> Response:
    if body.confirm != "DELETE":
        raise bad_request("confirm", "Type DELETE to confirm.", 422)
    if not body.export_offered or user.id not in _export_offered:
        raise bad_request("export_first", "Download your data first, then delete.", 409)
    from app.models import Absence, AuthSession, Case, CaseAssignment, Employment, PasswordReset, ReviewItem

    hid = user.household_id
    case_ids = [c.id for c in db.scalars(select(Case).where(Case.household_id == hid))]
    members = [u.id for u in db.scalars(select(User).where(User.household_id == hid))]
    # children before parents: nothing cascades in the database
    db.execute(delete(Reminder).where(Reminder.deadline_id.in_(select(Deadline.id).where(Deadline.household_id == hid))))
    for model in (Deadline, Document, Share, PlanItem, PayEntry, Translation, EvidenceEntry, ScreenerResult, EmergencyEvent,
                  LocatorCheck, OutboxMessage, Credential, CoachSession, Absence, Employment, ChatMessage, Person):
        db.execute(delete(model).where(model.household_id == hid))
    db.execute(delete(ReviewItem).where(ReviewItem.case_id.in_(case_ids)))
    db.execute(delete(CaseAssignment).where(CaseAssignment.case_id.in_(case_ids) | CaseAssignment.user_id.in_(members)))
    db.execute(delete(Case).where(Case.household_id == hid))
    db.execute(delete(Share).where(Share.grantee_user_id.in_(members)))
    db.execute(delete(AuthSession).where(AuthSession.user_id.in_(members)))
    db.execute(delete(PasswordReset).where(PasswordReset.user_id.in_(members)))
    db.execute(delete(User).where(User.household_id == hid))
    db.execute(delete(Household).where(Household.id == hid))
    db.commit()
    _export_offered.discard(user.id)
    response.delete_cookie(COOKIE, path="/")
    response.status_code = 204
    return response


@router.post("/me/quick-hide", status_code=204)
def quick_hide(response: Response, db: Session = Depends(get_db), user: User = Depends(current_user)) -> Response:
    end_session(db, None, user.id, everywhere=True)
    response.delete_cookie(COOKIE, path="/")
    response.headers["Clear-Site-Data"] = '"cache", "storage"'
    response.status_code = 204
    return response


class ShareIn(BaseModel):
    grantee_email: str
    scope: str = Field(pattern="^(family_plan|emergency_card|documents|case|permit_date|profile)$")


@router.get("/shares")
def shares(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> list[dict[str, Any]]:
    out = []
    for s in db.scalars(select(Share).where(Share.household_id == user.household_id)):
        g = db.get(User, s.grantee_user_id)
        out.append({"id": s.id, "grantee": g.name if g else "", "grantee_email": g.email if g else "", "scope": s.scope})
    return out


@router.post("/shares", status_code=201)
def add_share(body: ShareIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    g = db.scalar(select(User).where(User.email == body.grantee_email.lower().strip(), User.role == "trusted_contact"))
    if not g:
        raise bad_request("no_contact", "We couldn't find a trusted contact with that email.", 404)
    s = db.scalar(select(Share).where(Share.household_id == user.household_id, Share.grantee_user_id == g.id,
                                      Share.scope == body.scope)) or Share(household_id=user.household_id,
                                                                           grantee_user_id=g.id, scope=body.scope)
    db.add(s)
    db.commit()
    return {"id": s.id, "grantee": g.name, "scope": s.scope}


@router.delete("/shares/{share_id}", status_code=204)
def unshare(share_id: str, response: Response, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> Response:
    s = db.get(Share, share_id)
    if not s or s.household_id != user.household_id:
        raise not_found("share")
    db.delete(s)
    db.commit()
    response.status_code = 204
    return response


# ---------------- System ----------------
@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict[str, Any]:
    try:
        db.execute(select(1))
        db_ok = "ok"
    except Exception:  # noqa: BLE001
        db_ok = "error"
    ai_state = {"live": "available", "fixtures": "fixtures"}.get(ai.mode, "unavailable")
    search_state = {"live": "available", "fixtures": "fixtures"}.get(search.mode, "unavailable")
    return {"status": "ok" if db_ok == "ok" else "degraded", "ai": ai_state, "search": search_state, "db": db_ok}


@router.post("/internal/tick")
def tick(x_rootline_tick: str | None = Header(default=None), db: Session = Depends(get_db)) -> dict[str, int]:
    if not x_rootline_tick or not secrets.compare_digest(x_rootline_tick, settings.tick_secret):
        raise bad_request("unauthorized", "Not allowed.", 401)
    return notifier.tick(db)
