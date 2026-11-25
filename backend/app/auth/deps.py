"""Request dependencies: the current user, role gates, and household scope with auditing.

Rules (ARCHITECTURE.md, Roles and permissions):
- A role not allowed on a route gets 403.
- A record outside the caller's scope gets 404, so existence isn't leaked.
- Any read of another person's household writes an audit row.
"""
from __future__ import annotations

from collections.abc import Callable

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.audit import audit
from app.auth.security import COOKIE, user_for_token
from app.clock import as_utc, clock
from app.db import get_db
from app.models import Case, CaseAssignment, Household, Share, User

STAFF = ("caseworker", "accredited_rep", "attorney")


def current_user(db: Session = Depends(get_db), rl_session: str | None = Cookie(default=None)) -> User:
    user = user_for_token(db, rl_session)
    if not user:
        raise HTTPException(401, detail={"code": "unauthorized", "message": "Please sign in again."})
    return user


def require(*roles: str) -> Callable[..., User]:
    def dep(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, detail={"code": "forbidden", "message": "Your role can't do this."})
        return user

    dep.__rootline_roles__ = roles  # type: ignore[attr-defined]
    return dep


def not_found(what: str = "record") -> HTTPException:
    return HTTPException(404, detail={"code": "not_found", "message": f"We couldn't find that {what}."})


def staff_households(db: Session, user: User) -> set[str]:
    rows = db.execute(
        select(Case.household_id).join(CaseAssignment, CaseAssignment.case_id == Case.id)
        .where(CaseAssignment.user_id == user.id)
    ).all()
    return {r[0] for r in rows}


def shared_scopes(db: Session, user: User, household_id: str) -> set[str]:
    rows = db.scalars(select(Share).where(Share.grantee_user_id == user.id, Share.household_id == household_id)).all()
    return {s.scope for s in rows if not s.expires_at or as_utc(s.expires_at) > clock.now()}


def household_for(db: Session, user: User, household_id: str | None, *, scope: str | None = None,
                  reason: str = "case work") -> Household:
    """Resolve a household the caller may see, or 404. Audits reads by anyone but the owner."""
    hid = household_id or user.household_id
    if not hid:
        raise not_found("household")
    hh = db.get(Household, hid)
    if not hh:
        raise not_found("household")
    if user.role == "immigrant":
        if user.household_id != hid:
            raise not_found("household")
        return hh
    if user.role in STAFF:
        if hid not in staff_households(db, user):
            raise not_found("household")
    elif user.role == "trusted_contact":
        scopes = shared_scopes(db, user, hid)
        if not scopes or (scope and scope not in scopes):
            raise not_found("household")
    else:
        raise not_found("household")
    audit(db, user, "view", f"household:{hid}" + (f":{scope}" if scope else ""), reason, hid)
    return hh


def case_for(db: Session, user: User, case_id: str, reason: str = "case work") -> Case:
    case = db.get(Case, case_id)
    if not case:
        raise not_found("case")
    household_for(db, user, case.household_id, reason=reason)
    return case
