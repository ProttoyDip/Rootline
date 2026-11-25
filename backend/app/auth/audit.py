"""Every read of someone else's data writes an audit row: who, what, when, why (C3.3)."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import AuditLog, User


def audit(db: Session, actor: User, action: str, subject: str, reason: str, household_id: str | None = None) -> None:
    db.add(AuditLog(actor_id=actor.id, actor_role=actor.role, action=action, subject=subject,
                    reason=reason, household_id=household_id))
    db.commit()
