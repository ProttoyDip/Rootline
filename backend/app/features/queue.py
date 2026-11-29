"""Attorney Multiplier (ROUTE + READ) and Policy Radar (Tavily + READ + ROUTE)."""
from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.client import ai, prompt
from app.ai.keypool import ProviderUnavailable
from app.auth.audit import audit
from app.auth.deps import STAFF, case_for, not_found, require, staff_households
from app.clock import as_utc, clock
from app.db import get_db
from app.engines.route.summary import Fact, compose
from app.features.chat import message_dict
from app.features.common import bad_request, refresh_review, unavailable
from app.models import Case, ChatMessage, Deadline, Document, ReviewItem, RuleChange, RuleOverride, User
from app.search.tavily import search

router = APIRouter()

FIELD_LABELS = {"hearing_date": "hearing date", "hearing_time": "hearing time", "court": "court", "a_number": "A-number",
                "receipt_number": "receipt number", "full_name": "name", "date_of_birth": "date of birth",
                "expiry_date": "expiry date", "category": "category", "degree": "degree", "field_of_study": "field"}


def item_dict(db: Session, it: ReviewItem) -> dict[str, Any]:
    case = db.get(Case, it.case_id)
    return {"id": it.id, "case_id": it.case_id, "client_label": case.client_label if case else "", "kind": it.kind,
            "case_kind": case.kind if case else None, "language": case.language if case else None,
            "detained": case.detained if case else False, "score": it.score, "factors": it.factors, "status": it.status,
            "decided_by": it.decided_by, "decided_at": as_utc(it.decided_at).isoformat() if it.decided_at else None,
            "note": it.note, "detail": it.detail}


@router.get("/queue")
def queue(db: Session = Depends(get_db), user: User = Depends(require(*STAFF))) -> list[dict[str, Any]]:
    hids = staff_households(db, user)
    cases = db.scalars(select(Case).where(Case.household_id.in_(hids))).all()
    for c in cases:
        refresh_review(db, c)
    items = db.scalars(select(ReviewItem).where(ReviewItem.case_id.in_([c.id for c in cases]))).all()
    order = {"open": 0}
    return [item_dict(db, i) for i in sorted(items, key=lambda i: (order.get(i.status, 1), -i.score))]


def case_facts(db: Session, case: Case) -> list[Fact]:
    facts: list[Fact] = []
    n = 0
    from app.models import Person

    for d in db.scalars(select(Document).where(Document.household_id == case.household_id).order_by(Document.created_at)):
        owner = db.get(Person, d.person_id) if d.person_id else None
        whose = f"{owner.full_name}'s {d.kind.replace('_', ' ')}" if owner else f"The {d.kind.replace('_', ' ')}"
        for f in d.fields or []:
            if not f.get("value") or f.get("needs_check"):
                continue
            n += 1
            label = FIELD_LABELS.get(f["name"], f["name"].replace("_", " "))
            facts.append(Fact(f"F{n}", f"{whose} shows {label}: {f['value']}.",
                              {"kind": "document", "ref": f"{d.id}#{f['name']}",
                               "label": f"{owner.full_name.split()[-1] + ', ' if owner and owner.relation != 'self' else ''}{d.kind.replace('_', ' ')}"}))
    for dl in db.scalars(select(Deadline).where(Deadline.case_id == case.id, Deadline.status == "confirmed")):
        n += 1
        facts.append(Fact(f"F{n}", f"{dl.title} is confirmed for {as_utc(dl.due_at).date().isoformat() if dl.due_at else 'a date to confirm'}"
                                   f"{' at ' + dl.place if dl.place else ''}.",
                          {"kind": "official_source", "ref": dl.source_url, "label": f"rule {dl.rule_id} v{dl.rule_version}"}))
    for ev in case.missing_evidence or []:
        n += 1
        facts.append(Fact(f"F{n}", f"Missing from the file: {ev}.",
                          {"kind": "official_source", "ref": "https://www.uscis.gov/i-765", "label": "evidence checklist"}))
    return facts


@router.get("/queue/{item_id}")
def queue_item(item_id: str, db: Session = Depends(get_db), user: User = Depends(require(*STAFF))) -> dict[str, Any]:
    it = db.get(ReviewItem, item_id)
    if not it:
        raise not_found("case")
    case = case_for(db, user, it.case_id, reason="case review")
    summary = compose(case_facts(db, case))
    # only what was sent to the legal team, never the family's chat with the bot
    thread = db.scalars(select(ChatMessage).where(ChatMessage.household_id == case.household_id,
                                                  ChatMessage.to_rep == True).order_by(ChatMessage.seq))  # noqa: E712
    return {**item_dict(db, it), "summary": summary["sentences"], "dropped": summary["dropped"], "summary_mode": summary["mode"],
            "chat": [message_dict(m) for m in thread]}


class ReplyIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


@router.post("/queue/{item_id}/reply", status_code=201)
def reply(item_id: str, body: ReplyIn, db: Session = Depends(get_db),
          user: User = Depends(require("accredited_rep", "attorney"))) -> dict[str, Any]:
    it = db.get(ReviewItem, item_id)
    if not it:
        raise not_found("case")
    case = case_for(db, user, it.case_id, reason="case reply")
    message = ChatMessage(household_id=case.household_id, sender="rep", author_id=user.id, kind="message",
                          text=body.text.strip(), to_rep=True)
    db.add(message)
    if it.kind == "question":
        it.status, it.decided_by, it.decided_at = "answered", user.id, clock.now()
    db.commit()
    audit(db, user, "reply", f"review_item:{it.id}", "replied to the family")
    return message_dict(message)


class DecisionIn(BaseModel):
    decision: str = Field(pattern="^(approve|edit|reject)$")
    note: str | None = Field(default=None, max_length=2000)


@router.post("/queue/{item_id}/decision")
def decide(item_id: str, body: DecisionIn, db: Session = Depends(get_db),
           user: User = Depends(require("accredited_rep", "attorney"))) -> dict[str, Any]:
    it = db.get(ReviewItem, item_id)
    if not it:
        raise not_found("case")
    case_for(db, user, it.case_id, reason="case decision")
    if body.decision == "edit" and not body.note:
        raise bad_request("note_required", "Add a note saying what needs to change.", 422)
    it.status = {"approve": "approved", "edit": "edited", "reject": "rejected"}[body.decision]
    it.decided_by, it.decided_at, it.note = user.id, clock.now(), body.note
    db.commit()
    audit(db, user, f"decision:{it.status}", f"review_item:{it.id}", body.note or "case decision")
    return item_dict(db, it)


# ---------------- Policy Radar ----------------
def _change_dict(c: RuleChange) -> dict[str, Any]:
    return {"id": c.id, "rule_file": c.rule_file, "rule_key": c.rule_key, "proposed_row": c.proposed_row,
            "summary": c.summary, "summary_mode": c.summary_mode, "source_url": c.source_url,
            "affected_case_ids": c.affected_case_ids, "status": c.status, "approved_by": c.approved_by,
            "proposed_at": as_utc(c.proposed_at).isoformat()}


@router.get("/policy-radar")
def policy_list(db: Session = Depends(get_db), user: User = Depends(require(*STAFF))) -> list[dict[str, Any]]:
    return [_change_dict(c) for c in db.scalars(select(RuleChange).order_by(RuleChange.proposed_at.desc()))]


FEE = re.compile(r"\$\s?(\d{2,4})(?:\.00)?")


def propose_from_page(db: Session, page: dict[str, Any], affected: list[str]) -> RuleChange | None:
    """A page mentioning an I-765 fee becomes a *pending* change. The live rule is untouched."""
    text = f"{page.get('title', '')} {page.get('content', '')}"
    if "765" not in text or not FEE.search(text):
        return None
    if db.scalar(select(RuleChange).where(RuleChange.source_url == page["url"], RuleChange.status == "pending")):
        return None
    usd = int(FEE.search(text).group(1))  # type: ignore[union-attr]
    try:
        summary = ai.chat("policy_summary.v1", [{"role": "system", "content": prompt("policy_summary.v1")},
                                                {"role": "user", "content": text[:4000]}], timeout=20).strip()
        mode = ai.mode
    except ProviderUnavailable:
        summary, mode = page.get("content", "")[:400], "extract"
    change = RuleChange(rule_file="filing", rule_key="fee.I-765.c8_initial", summary=summary, summary_mode=mode,
                        source_url=page["url"], affected_case_ids=affected,
                        proposed_row={"value": {"usd": usd}, "source_url": page["url"],
                                      "effective_from": clock.now().date().isoformat(), "review_by": "2027-12-31"})
    db.add(change)
    db.commit()
    return change


@router.post("/policy-radar/scan", status_code=202)
def policy_scan(db: Session = Depends(get_db), user: User = Depends(require("attorney"))) -> dict[str, Any]:
    try:
        pages = search.search("policy", "USCIS I-765 filing fee change")
    except ProviderUnavailable as exc:
        raise unavailable(exc, "Check uscis.gov/g-1055 by hand.") from exc
    affected = [c.id for c in db.scalars(select(Case).where(Case.household_id.in_(staff_households(db, user))))
                if c.kind in ("asylum", "work_permit")]
    created = [c for p in pages if (c := propose_from_page(db, p, affected))]
    return {"scanned": len(pages), "proposed": [_change_dict(c) for c in created],
            "sources": [{"url": p["url"], "fetched_at": p["fetched_at"]} for p in pages]}


@router.post("/policy-radar/{change_id}/approve")
def policy_approve(change_id: str, db: Session = Depends(get_db), user: User = Depends(require("attorney"))) -> dict[str, Any]:
    from app.engines.rule import engine

    c = db.get(RuleChange, change_id)
    if not c:
        raise not_found("rule change")
    if c.status != "pending":
        raise bad_request("not_pending", "This change was already decided.", 409)
    row = {**c.proposed_row, "reviewed_by": f"{user.role}:{user.name}", "version": f"override-{c.id[:6]}"}
    db.add(RuleOverride(rule_file=c.rule_file, rule_key=c.rule_key, row=row, approved_by=user.id))
    c.status, c.approved_by, c.decided_at = "approved", user.id, clock.now()
    db.commit()
    engine.set_override(c.rule_file, c.rule_key, row)
    audit(db, user, "rule_change:approved", f"rule:{c.rule_file}:{c.rule_key}", c.source_url)
    return _change_dict(c)
