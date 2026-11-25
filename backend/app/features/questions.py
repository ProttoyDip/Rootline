"""Ask your representative (ROUTE). Rootline never answers a question about someone's case:
it routes the question to a person. Emergency phrases open the emergency flow instead (safety gate)."""
from __future__ import annotations

import unicodedata
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai import guard
from app.auth.deps import household_for, require
from app.db import get_db
from app.engines.route import risk
from app.engines.rule import engine
from app.features.common import open_case
from app.models import ReviewItem, User

router = APIRouter()


def _norm(s: str) -> str:
    return unicodedata.normalize("NFKC", s).casefold()


def is_emergency(text: str) -> bool:
    t = _norm(text)
    return any(_norm(p) in t for p in engine.require("safety", "emergency_phrases").value)


class QuestionIn(BaseModel):
    text: str = Field(min_length=2, max_length=2000)


@router.post("/questions", status_code=201)
def ask(body: QuestionIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    if is_emergency(body.text):
        return {"emergency": True, "routed": False, "next": "/emergency",
                "message": "This sounds like an emergency. Hold the emergency button, and open your rights card."}
    hh = household_for(db, user, None)
    g = guard.check(body.text)
    case = open_case(db, hh.id)
    routed_to = None
    if case:
        score, factors = risk.score(days_to_deadline=None, detained=case.detained, missing_evidence=[], language=case.language)
        item = ReviewItem(case_id=case.id, kind="question", score=min(100, score + 35),
                          factors=[*factors, {"name": "question", "value": "asked", "points": 35}], detail=body.text[:2000])
        db.add(item)
        db.commit()
        routed_to = "your legal team"
    return {"emergency": False, "routed": True, "routed_to": routed_to, "guard": g.status,
            "message": "We sent your question to your legal team. Rootline does not answer legal questions itself."}
