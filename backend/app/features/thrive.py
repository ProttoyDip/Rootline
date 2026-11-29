"""Thrive features. Each is mostly a rules table + a READ schema + one screen."""
from __future__ import annotations

import random
from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.client import ai, prompt
from app.ai.keypool import ProviderUnavailable
from app.auth.deps import STAFF, household_for, not_found, require
from app.clock import as_utc, clock
from app.db import get_db
from app.engines.remind import notifier
from app.engines.rule import compute, engine
from app.engines.rule.engine import StaleRule
from app.features.common import bad_request, content, locale_or_en, person_dict
from app.models import (
    Absence,
    CoachSession,
    Credential,
    Deadline,
    Document,
    Employment,
    Household,
    JobListing,
    OutboxMessage,
    PayEntry,
    Person,
    PlanItem,
    User,
)

router = APIRouter()


# ---------------- Permit Gap Radar ----------------
def _permit_from_docs(db: Session, household_id: str) -> list[dict[str, Any]]:
    out = []
    for d in db.scalars(select(Document).where(Document.household_id == household_id, Document.kind == "work_permit")):
        f = {x["name"]: x for x in d.fields or []}
        exp = (f.get("expiry_date") or {}).get("value")
        if exp and not (f.get("expiry_date") or {}).get("needs_check"):
            person = db.get(Person, d.person_id) if d.person_id else None
            st = compute.permit_status(date.fromisoformat(exp), clock.now().date())
            out.append({"person_label": person.full_name if person else "You", "category": (f.get("category") or {}).get("value"),
                        "source_document_id": d.id, **st})
    return out


@router.get("/permit-radar")
def permit_radar(db: Session = Depends(get_db),
                 user: User = Depends(require("immigrant", "recruiter", *STAFF))) -> list[dict[str, Any]]:
    today = clock.now().date()
    if user.role == "recruiter":
        out = []
        for e in db.scalars(select(Employment).where(Employment.org_id == user.org_id)):
            hh = db.get(Household, e.household_id)
            if not hh or not hh.consent_permit_share:
                continue  # no consent: the employer sees nothing
            out.append({"person_label": e.person_label, "category": e.permit_category,
                        **compute.permit_status(e.permit_expires, today)})
        return sorted(out, key=lambda x: x.get("days_left") or 0)
    hh = household_for(db, user, None if user.role == "immigrant" else None, reason="permit radar") \
        if user.role == "immigrant" else None
    if hh is None:
        raise bad_request("household_required", "Open a client's case to see their permit.", 400)
    return _permit_from_docs(db, hh.id)


# ---------------- Benefits Navigator ----------------
@router.get("/benefits/{household_id}")
def benefits(household_id: str, db: Session = Depends(get_db), user: User = Depends(require("immigrant", *STAFF))) -> dict[str, Any]:
    hh = household_for(db, user, household_id, reason="benefits screening")
    people = db.scalars(select(Person).where(Person.household_id == hh.id)).all()
    results = [r for p in people for r in compute.benefits_for(person_dict(p), hh.state)]
    ex = content("explainers")
    loc = locale_or_en(user.locale)
    return {"results": results, "public_charge": {**ex["public_charge"][loc], "source_url": ex["public_charge"]["source_url"],
                                                  "review_status": ex["review_status"]},
            "who_sees": "Benefit agencies may share some data with immigration authorities. Ask your representative "
                        "before you apply.", "who_sees_source": "https://www.kff.org/immigrant-health/potential-implications-of-the-new-medicaid-data-sharing-agreement-between-cms-and-ice/"}


# ---------------- Family Safety Plan + emergency card ----------------
def _plan(db: Session, hh: Household) -> dict[str, Any]:
    r = compute.family_plan_steps(hh.state)
    if isinstance(r, StaleRule):
        return {"state": hh.state, "stale": r.to_dict(), "items": []}
    saved = {p.key: p for p in db.scalars(select(PlanItem).where(PlanItem.household_id == hh.id))}
    items = [{"id": s["key"], "label": s["label"], "url": s.get("url"), "done": bool(saved.get(s["key"]) and saved[s["key"]].done),
              "value": saved[s["key"]].value if s["key"] in saved else None} for s in r.value["steps"]]
    return {"state": hh.state, "state_name": r.value["state_name"], "rule": r.ref.to_dict(), "items": items,
            "done": sum(i["done"] for i in items), "total": len(items)}


@router.get("/family-plan")
def family_plan(household_id: str | None = None, db: Session = Depends(get_db),
                user: User = Depends(require("immigrant", "trusted_contact"))) -> dict[str, Any]:
    hh = household_for(db, user, household_id, scope="family_plan", reason="family plan")
    return _plan(db, hh)


class PlanItemIn(BaseModel):
    done: bool | None = None
    value: str | None = Field(default=None, max_length=500)


@router.put("/family-plan/items/{item_id}")
def family_plan_item(item_id: str, body: PlanItemIn, db: Session = Depends(get_db),
                     user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    keys = {i["id"] for i in _plan(db, hh)["items"]}
    if item_id not in keys:
        raise not_found("plan step")
    row = db.scalar(select(PlanItem).where(PlanItem.household_id == hh.id, PlanItem.key == item_id)) or PlanItem(
        household_id=hh.id, key=item_id)
    if body.done is not None:
        row.done = body.done
    if body.value is not None:
        row.value = body.value
    db.add(row)
    db.commit()
    return _plan(db, hh)


@router.get("/emergency-card")
def emergency_card(household_id: str | None = None, db: Session = Depends(get_db),
                   user: User = Depends(require("immigrant", "trusted_contact"))) -> dict[str, Any]:
    from app.vault.crypto import decrypt_str, mask_a_number

    hh = household_for(db, user, household_id, scope="emergency_card", reason="emergency card")
    people = db.scalars(select(Person).where(Person.household_id == hh.id)).all()
    plan = _plan(db, hh)
    caregiver = next((i["value"] for i in plan["items"] if i["id"] == "caregiver"), None)
    contacts = next((i["value"] for i in plan["items"] if i["id"] == "contacts"), None)
    return {"household": hh.name, "people": [{"name": p.full_name, "relation": p.relation,
                                               "a_number": mask_a_number(decrypt_str(p.a_number_enc)) if p.a_number_enc else None}
                                              for p in people],
            "caregiver": caregiver, "contacts": contacts, "rights_card_url": "/encounter",
            "note": "Show this card if you need help. It does not replace legal papers."}


# ---------------- School Continuity ----------------
@router.get("/school")
def school(locale: str | None = None, db: Session = Depends(get_db),
           user: User = Depends(require("immigrant", "trusted_contact"))) -> dict[str, Any]:
    ex = content("explainers")
    loc = locale_or_en(locale or user.locale)
    out: dict[str, Any] = {"rights": {**ex["school"][loc], "source_url": ex["school"]["source_url"],
                                      "review_status": ex["review_status"], "locale": loc}}
    if user.role == "immigrant":
        hh = household_for(db, user, None)
        kids = db.scalars(select(Person).where(Person.household_id == hh.id, Person.relation == "child")).all()
        plan = _plan(db, hh)
        out["children"] = [person_dict(k) for k in kids]
        out["pickup"] = next((i["value"] for i in plan["items"] if i["id"] == "school_pickup"), None)
        out["absences"] = [{"person_id": a.person_id, "day": a.day.isoformat()}
                           for a in db.scalars(select(Absence).where(Absence.household_id == hh.id).order_by(Absence.day))]
        out["nudges"] = [m.body for m in db.scalars(select(OutboxMessage).where(OutboxMessage.household_id == hh.id,
                                                                                 OutboxMessage.kind == "school_nudge"))]
    return out


NUDGE = {
    "en": "We noticed {name} has missed a few school days. If something is making school hard right now, the school counselor can help, and your child has a right to be there.",
    "es": "Notamos que {name} faltó algunos días a la escuela. Si algo está dificultando la escuela, el consejero escolar puede ayudar, y su hijo tiene derecho a estar allí.",
    "bn": "আমরা দেখেছি {name} কয়েক দিন স্কুলে যায়নি। এখন স্কুলে যাওয়া কঠিন হলে স্কুলের কাউন্সেলর সাহায্য করতে পারেন, আর আপনার সন্তানের সেখানে থাকার অধিকার আছে।",
    "ht": "Nou remake {name} rate kèk jou lekòl. Si gen yon bagay ki fè lekòl difisil kounye a, konseye lekòl la ka ede, epi pitit ou gen dwa pou l la.",
    "ar": "لاحظنا أن {name} غاب بضعة أيام عن المدرسة. إذا كان هناك ما يجعل المدرسة صعبة الآن، يمكن للمرشد المدرسي المساعدة، ولطفلك الحق في أن يكون هناك.",
}


class AbsenceIn(BaseModel):
    person_id: str
    date: date


@router.post("/school/absences", status_code=201)
def absence(body: AbsenceIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    kid = db.get(Person, body.person_id)
    if not kid or kid.household_id != hh.id or kid.relation != "child":
        raise not_found("child")
    if not db.scalar(select(Absence).where(Absence.person_id == kid.id, Absence.day == body.date)):
        db.add(Absence(household_id=hh.id, person_id=kid.id, day=body.date))
        db.commit()
    days = [a.day for a in db.scalars(select(Absence).where(Absence.person_id == kid.id))]
    prior = db.scalar(select(OutboxMessage).where(OutboxMessage.household_id == hh.id, OutboxMessage.kind == "school_nudge",
                                                  OutboxMessage.ref == kid.id).order_by(OutboxMessage.created_at.desc()))
    already = date.fromisoformat(prior.recipient.split("|")[1]) if prior and "|" in prior.recipient else None
    start = compute.should_nudge(days, already)
    nudged = False
    if start:
        text = NUDGE.get(user.locale, NUDGE["en"]).format(name=kid.full_name.split()[0])
        notifier.send(db, channel="in_app", recipient=f"{user.id}|{start.isoformat()}", body=text, kind="school_nudge",
                      ref=kid.id, household_id=hh.id)
        db.commit()
        nudged = True
    return {"logged": body.date.isoformat(), "nudged": nudged}


# ---------------- Credential-to-Career ----------------
class CredentialIn(BaseModel):
    document_id: str | None = None
    goal: str = Field(pattern="^(licensed_engineer|office_job)$")
    state: str = "NY"
    field: str | None = None
    degree: str | None = None
    country: str | None = None


@router.post("/credentials")
def credentials(body: CredentialIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    field, degree, country = body.field, body.degree, body.country
    if body.document_id:
        d = db.get(Document, body.document_id)
        if not d or d.household_id != hh.id:
            raise not_found("document")
        f = {x["name"]: x.get("value") for x in d.fields or [] if not x.get("needs_check")}
        field = field or f.get("field_of_study")
        degree = degree or f.get("degree")
        country = country or f.get("country")
    r = engine.get("family", "credentials")
    if isinstance(r, StaleRule):
        return {"stale": r.to_dict()}
    goal = r.value["goals"][body.goal]
    field_key = (field or "").lower().replace(" ", "_")
    db.add(Credential(household_id=hh.id, field=field_key or "unknown", degree=degree or "", country=country or "", goal=body.goal))
    db.commit()
    return {"goal": body.goal, "evaluation": goal["evaluation"], "why": goal["why"], "licence_steps": goal["licence_steps"],
            "licence_url": goal["licence_url"], "field": field, "degree": degree, "country": country, "rule": r.ref.to_dict(),
            "field_matches_goal": (not goal["fields"]) or field_key in goal["fields"]}


class ConsentIn(BaseModel):
    recruiter_matching: bool | None = None
    permit_date_sharing: bool | None = None


@router.put("/consents")
def consents(body: ConsentIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    if body.recruiter_matching is not None:
        hh.consent_recruiter = body.recruiter_matching
    if body.permit_date_sharing is not None:
        hh.consent_permit_share = body.permit_date_sharing
    db.commit()
    return {"recruiter_matching": hh.consent_recruiter, "permit_date_sharing": hh.consent_permit_share}


@router.get("/matches")
def matches(db: Session = Depends(get_db), user: User = Depends(require("immigrant", "recruiter"))) -> list[dict[str, Any]]:
    r = engine.require("family", "credentials")
    if user.role == "immigrant":
        hh = household_for(db, user, None)
        creds = db.scalars(select(Credential).where(Credential.household_id == hh.id)).all()
        fields = {mf for c in creds for mf in r.value["goals"][c.goal]["match_fields"]}
        jobs = db.scalars(select(JobListing).where(JobListing.field.in_(fields))).all() if fields else []
        return [{"id": j.id, "title": j.title, "field": j.field, "state": j.state, "needs_license": j.needs_license,
                 "visible_to_recruiter": hh.consent_recruiter} for j in jobs]
    out = []
    jobs = db.scalars(select(JobListing).where(JobListing.org_id == user.org_id)).all()
    for hh in db.scalars(select(Household).where(Household.consent_recruiter == True)):  # noqa: E712 (SQL Server rejects "IS 1")
        for c in db.scalars(select(Credential).where(Credential.household_id == hh.id)):
            mf = set(r.value["goals"][c.goal]["match_fields"])
            for j in jobs:
                if j.field in mf:
                    owner = db.scalar(select(User).where(User.household_id == hh.id, User.role == "immigrant"))
                    out.append({"candidate": owner.name if owner else "Candidate", "degree": c.degree, "field": c.field,
                                "country": c.country, "role_id": j.id, "role_title": j.title})
    return out


class RoleIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    field: str = Field(min_length=2, max_length=60)
    state: str = "NY"
    needs_license: bool = False


@router.post("/roles", status_code=201)
def post_role(body: RoleIn, db: Session = Depends(get_db), user: User = Depends(require("recruiter"))) -> dict[str, Any]:
    j = JobListing(org_id=user.org_id, title=body.title, field=body.field.lower(), state=body.state, needs_license=body.needs_license)
    db.add(j)
    db.commit()
    return {"id": j.id, "title": j.title, "field": j.field}


@router.get("/roles")
def list_roles(db: Session = Depends(get_db), user: User = Depends(require("recruiter"))) -> list[dict[str, Any]]:
    return [{"id": j.id, "title": j.title, "field": j.field, "state": j.state, "needs_license": j.needs_license}
            for j in db.scalars(select(JobListing).where(JobListing.org_id == user.org_id))]


# ---------------- Situation English + Citizenship Voice Coach ----------------
def _q(qid: str) -> dict[str, Any]:
    return next(q for q in engine.require("civics", "practice_questions").value if q["id"] == qid)


def _coach_state(s: CoachSession) -> dict[str, Any]:
    rules = engine.require("civics", "test_rules")
    q = _q(s.question_ids[s.asked]) if not s.finished and s.asked < len(s.question_ids) else None
    return {"session_id": s.id, "mode": s.mode, "asked": s.asked, "correct": s.correct, "wrong": s.wrong,
            "finished": s.finished, "outcome": s.outcome, "question": q["q"] if q else None, "question_id": q["id"] if q else None,
            "speech_available": False, "rules": rules.value, "rule": rules.ref.to_dict()}


class CoachIn(BaseModel):
    mode: str = Field(pattern="^(civics|situation_english)$")


@router.post("/coach/session", status_code=201)
def coach_session(body: CoachIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    if body.mode == "situation_english":
        dls = db.scalars(select(Deadline).where(Deadline.household_id == hh.id, Deadline.status == "confirmed")).all()
        upcoming = sorted([d for d in dls if d.due_at and as_utc(d.due_at) >= clock.now()], key=lambda d: as_utc(d.due_at or clock.now()))
        if not upcoming:
            return {"mode": body.mode, "lesson": None, "event": None, "message": "no_upcoming_events"}
        event = f"{upcoming[0].title} at {upcoming[0].place or 'the office'}"
        try:
            lesson = ai.chat("situation_english.v1", [{"role": "user", "content": prompt("situation_english.v1").replace("{event}", event)}],
                             timeout=25)
        except ProviderUnavailable:
            return {"mode": body.mode, "lesson": None, "event": event, "message": "ai_unavailable"}
        from app.ai import guard

        if guard.check(lesson, role="assistant").blocked:
            return {"mode": body.mode, "lesson": None, "event": event, "message": "ai_unavailable"}
        return {"mode": body.mode, "lesson": lesson, "event": event, "lesson_mode": ai.mode}
    rules = engine.require("civics", "test_rules").value
    bank = [q["id"] for q in engine.require("civics", "practice_questions").value]
    rng = random.Random(f"{hh.id}:{clock.now().isoformat()}")
    ids = rng.sample(bank, k=min(rules["asked"], len(bank)))
    s = CoachSession(household_id=hh.id, mode="civics", question_ids=ids)
    db.add(s)
    db.commit()
    return _coach_state(s)


class AnswerIn(BaseModel):
    session_id: str
    text: str = Field(min_length=1, max_length=300)


@router.post("/coach/answer")
def coach_answer(body: AnswerIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    s = db.get(CoachSession, body.session_id)
    if not s or s.household_id != user.household_id:
        raise not_found("practice session")
    if s.finished:
        return _coach_state(s)
    q = _q(s.question_ids[s.asked])
    right = compute.civics_check(body.text, q["a"])
    s.asked += 1
    s.correct += int(right)
    s.wrong += int(not right)
    outcome = compute.civics_outcome(s.correct, s.wrong, s.asked)
    if outcome or s.asked >= len(s.question_ids):
        s.finished, s.outcome = True, outcome or ("pass" if s.correct >= 12 else "fail")
    db.commit()
    return {**_coach_state(s), "last": {"correct": right, "accepted": q["a"][0]}}


class CitizenshipIn(BaseModel):
    resident_since: date
    married_to_citizen: bool = False
    trips: list[dict[str, date]] = []


@router.post("/citizenship/eligibility-date")
def citizenship(body: CitizenshipIn, user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    trips = [(t["left"], t["returned"]) for t in body.trips if "left" in t and "returned" in t]
    return compute.naturalization_date(body.resident_since, body.married_to_citizen, trips)


# ---------------- Remittance Saver ----------------
@router.get("/remittance/estimate")
def remittance(corridor: str = Query(pattern="^US-(BD|MX|HT)$"), amount_usd: float = Query(gt=0, le=100000),
               funding: str = Query(pattern="^(cash|card|bank)$"), times_per_year: int = Query(default=12, ge=1, le=365),
               user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    out = compute.remittance(amount_usd, funding, corridor)
    if "stale" not in out:
        out["yearly_saving_by_card_usd"] = compute.yearly_saving(amount_usd, times_per_year) if funding == "cash" else 0.0
    return out


# ---------------- Pay & Home Proof ----------------
class PayIn(BaseModel):
    week_of: date
    hours: float = Field(ge=0, le=168)
    paid_usd: float = Field(ge=0, le=100000)


def _pay_summary(db: Session, hh: Household) -> dict[str, Any]:
    entries = db.scalars(select(PayEntry).where(PayEntry.household_id == hh.id).order_by(PayEntry.week_of)).all()
    rows = [{"id": e.id, "week_of": e.week_of.isoformat(), **compute.wage_check(e.hours, e.paid_usd, hh.state, "nyc")}
            for e in entries]
    total = round(sum(r.get("shortfall_usd", 0) for r in rows), 2)
    return {"entries": rows, "total_shortfall_usd": total}


@router.get("/pay-entries")
def pay_entries(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    return _pay_summary(db, household_for(db, user, None))


@router.post("/pay-entries", status_code=201)
def add_pay(body: PayIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    db.add(PayEntry(household_id=hh.id, week_of=body.week_of, hours=body.hours, paid_usd=body.paid_usd))
    db.commit()
    return _pay_summary(db, hh)


@router.get("/pay-entries/complaint-draft")
def complaint_draft(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    s = _pay_summary(db, hh)
    agency = engine.require("money", f"complaint.{hh.state}")
    lines = [f"- Week of {r['week_of']}: worked {r['hours']} hours, paid ${r['paid_usd']:.2f}, "
             f"minimum would be ${r['owed_at_min_usd']:.2f}, short ${r['shortfall_usd']:.2f}" for r in s["entries"]
             if r.get("shortfall_usd")]
    text = (f"To: {agency.value['agency']}\n\nI am writing to report unpaid wages.\n\nMy name: {user.name}\n"
            f"Employer: [employer name and address]\n\n" + "\n".join(lines) +
            f"\n\nTotal unpaid: ${s['total_shortfall_usd']:.2f}\nI have pay stubs and my own hours log.\n\n[Your signature]")
    return {"draft": text, "send_yourself_at": agency.value["url"], "rule": agency.ref.to_dict(),
            "note": "Rootline never sends this. You decide whether and where to send it."}


@router.get("/renter-packet")
def renter_packet(db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    hh = household_for(db, user, None)
    pay = _pay_summary(db, hh)
    months = sorted({e["week_of"][:7] for e in pay["entries"]})
    return {"name": user.name, "household": hh.name,
            "sections": [{"title": "Proof of income", "items": [f"Pay log for {len(pay['entries'])} weeks ({', '.join(months) or 'none yet'})"]},
                         {"title": "Other proof you can add", "items": ["Letter from employer", "Bank statements",
                                                                         "Reference from a past landlord", "Remittance receipts"]}],
            "note": "Print or save this page as PDF. It shows only what you choose to include."}
