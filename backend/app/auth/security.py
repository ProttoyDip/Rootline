"""Passwords (argon2id) and server-side sessions. Tokens are stored only as SHA-256 hashes."""
from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.clock import as_utc, clock
from app.config import settings
from app.models import AuthSession, User

_ph = PasswordHasher()
COOKIE = "rl_session"


def hash_password(pw: str) -> str:
    return _ph.hash(pw)


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return _ph.verify(hashed, pw)
    except VerifyMismatchError:
        return False


def _h(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=_h(token), user_id=user.id,
                       expires_at=clock.now() + timedelta(days=settings.session_days)))
    db.commit()
    return token


def user_for_token(db: Session, token: str | None) -> User | None:
    if not token:
        return None
    s = db.scalar(select(AuthSession).where(AuthSession.token_hash == _h(token)))
    if not s or s.revoked or as_utc(s.expires_at) <= clock.now():
        return None
    return db.get(User, s.user_id)


def end_session(db: Session, token: str | None, user_id: str | None = None, everywhere: bool = False) -> None:
    if everywhere and user_id:
        db.execute(update(AuthSession).where(AuthSession.user_id == user_id).values(revoked=True))
    elif token:
        db.execute(update(AuthSession).where(AuthSession.token_hash == _h(token)).values(revoked=True))
    db.commit()
