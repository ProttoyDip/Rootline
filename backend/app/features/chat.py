"""The help chat. Sensitive messages go to a person; app and general immigration questions may be answered,
and only from the app guide or official sources. Anything else is refused (CLAUDE.md: AI reads and drafts,
a representative makes every legal judgement)."""
from __future__ import annotations

import json
import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import guard
from app.ai.client import ai, prompt
from app.ai.keypool import ProviderUnavailable
from app.auth.deps import household_for, require
from app.clock import as_utc
from app.db import get_db
from app.engines.read.patterns import a_numbers, receipts
from app.engines.route import risk
from app.engines.rule import engine
from app.features.common import open_case
from app.features.questions import is_emergency
from app.models import ChatMessage, ReviewItem, User
from app.search.tavily import search

router = APIRouter()

LANGUAGES = {"en": "English", "es": "Spanish", "bn": "Bangla", "ht": "Haitian Creole", "ar": "Arabic"}
ROUTES = ("app", "general", "sensitive", "off_topic")
# an email address, or seven or more digits (phone, SSN, card, date of birth): personal, so it stays inside
PERSONAL = re.compile(r"[^\s@]+@[^\s@]+\.\w+|(?:\d[\s().-]*){7,}")


def is_sensitive(text: str) -> bool:
    """Fixed rules that run before any outside service sees the message."""
    if a_numbers(text) or receipts(text) or PERSONAL.search(text):
        return True
    t = " ".join(text.casefold().split())
    return any(str(p).casefold() in t for p in engine.require("safety", "sensitive_topics").value)


def _ask(prompt_id: str, system: str, user: str, **kwargs: Any) -> str:
    out = ai.chat(prompt_id, [{"role": "system", "content": system}, {"role": "user", "content": user}], **kwargs)
    return re.sub(r"<think>.*?</think>", "", out, flags=re.S).strip()


def classify(text: str) -> str | None:
    try:
        raw = _ask("chat_route.v1", prompt("chat_route.v1"), text, timeout=20, json_mode=True)
        found = re.search(r"\{.*\}", raw, re.S)
        route = json.loads(found.group(0)).get("route") if found else None
    except (ProviderUnavailable, ValueError, AttributeError):
        return None
    return route if route in ROUTES else None


def answer(route: str, text: str, locale: str) -> tuple[str, list[dict[str, str]]] | None:
    """A checked answer, or None when there is nothing safe to say."""
    language = LANGUAGES[locale]
    sources: list[dict[str, str]] = []
    try:
        if route == "app":
            out = _ask("app_guide.v1", prompt("app_guide.v1").replace("{language}", language), text, timeout=30)
        else:
            results = search.search("help", text)[:4]
            if not results:
                return None
            numbered = "\n\n".join(f"[{i}] {r['title']}\n{r['url']}\n{r['content']}" for i, r in enumerate(results, 1))
            system = prompt("chat_answer.v1").replace("{language}", language)
            out = _ask("chat_answer.v1", system, f"Sources:\n{numbered}\n\nQuestion: {text}", timeout=30)
            cited = {int(n) for n in re.findall(r"\[(\d+)\]", out)}
            if not cited or any(n < 1 or n > len(results) for n in cited):
                return None  # never an uncited answer
            sources = [{"n": str(n), "title": results[n - 1]["title"], "url": results[n - 1]["url"]} for n in sorted(cited)]
    except ProviderUnavailable:
        return None
    if not out or "NOT_COVERED" in out or guard.check(out, role="assistant").blocked:
        return None
    return out[:4000], sources


def send_to_rep(db: Session, household_id: str, message: ChatMessage) -> bool:
    """Mark the message for the legal team and keep one open question item per case. False: no representative."""
    message.to_rep = True
    case = open_case(db, household_id)
    if not case:
        return False
    item = db.scalar(select(ReviewItem).where(ReviewItem.case_id == case.id, ReviewItem.kind == "question",
                                              ReviewItem.status == "open"))
    if not item:
        score, factors = risk.score(days_to_deadline=None, detained=case.detained, missing_evidence=[], language=case.language)
        item = ReviewItem(case_id=case.id, kind="question", score=min(100, score + 35),
                          factors=[*factors, {"name": "question", "value": "asked", "points": 35}])
        db.add(item)
    item.detail = message.text
    return True


def message_dict(m: ChatMessage) -> dict[str, Any]:
    return {"id": m.seq, "sender": m.sender, "kind": m.kind, "text": m.text, "sources": m.sources or [],
            "to_rep": m.to_rep, "at": as_utc(m.created_at).isoformat()}


class ChatIn(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    locale: str | None = None
    to_rep: bool = False


@router.get("/chat")
def history(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> list[dict[str, Any]]:
    hh = household_for(db, user, None)
    rows = db.scalars(select(ChatMessage).where(ChatMessage.household_id == hh.id).order_by(ChatMessage.seq.desc()).limit(60))
    return [message_dict(m) for m in reversed(list(rows))]


@router.post("/chat", status_code=201)
def send(body: ChatIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    text = body.text
    locale = body.locale if body.locale in LANGUAGES else (user.locale if user.locale in LANGUAGES else "en")
    mine = ChatMessage(household_id=hh.id, sender="family", author_id=user.id, kind="message", text=text)

    reply, kind = "", ""
    sources: list[dict[str, str]] = []
    if is_emergency(text) and not body.to_rep:
        kind = "emergency"  # only holding the face sends an alert
    elif body.to_rep or is_sensitive(text):
        kind = "routed"
    elif guard.check(text).blocked:
        kind = "refused"
    else:
        route = classify(text)
        if route == "off_topic":
            kind = "refused"
        elif route == "sensitive":
            kind = "routed"
        else:
            found = answer(route, text, locale) if route else None
            if found:
                kind, (reply, sources) = "answer", found
            else:
                kind = "unsure"

    if kind in ("routed", "unsure") and not send_to_rep(db, hh.id, mine):
        kind = "no_rep"
    db.add(mine)
    db.flush()  # the question is numbered before its reply
    bot = ChatMessage(household_id=hh.id, sender="bot", kind=kind, text=reply, sources=sources)
    db.add(bot)
    db.commit()
    return {"messages": [message_dict(mine), message_dict(bot)]}
