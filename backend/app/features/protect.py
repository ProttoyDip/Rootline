"""Protect features: Encounter Mode, Find My Family, Scam Shield, Filing Pre-flight,
Safe Translation Check and Survivor Safe Path."""
from __future__ import annotations

import json
import re
import unicodedata
from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai.client import ai, prompt
from app.ai.keypool import ProviderUnavailable
from app.auth.deps import STAFF, case_for, household_for, not_found, require
from app.clock import as_utc, clock
from app.db import get_db
from app.engines.read import patterns as P
from app.engines.remind import notifier
from app.engines.rule import compute, engine
from app.engines.rule.engine import StaleRule
from app.features.common import bad_request, content, locale_or_en, unavailable
from app.models import (
    Document,
    EmergencyEvent,
    EvidenceEntry,
    LocatorCheck,
    OutboxMessage,
    Person,
    ScreenerResult,
    Share,
    Translation,
    User,
)
from app.search.tavily import search
from app.vault.crypto import decrypt_str, encrypt_str, mask_a_number

router = APIRouter()


# ---------------- Encounter Mode ----------------
@router.get("/rights-card")
def rights_card(locale: str | None = None, user: User = Depends(require("immigrant", "trusted_contact"))) -> dict[str, Any]:
    """Only the vetted file. No AI client is imported for this route's data (C1.3)."""
    c = content("rights")
    loc = locale_or_en(locale or user.locale)
    card = c["cards"][loc]
    return {"locale": loc, "version": c["version"], "source_url": c["source_url"], "review_status": c["review_status"],
            "reviewed_by": c["reviewed_by"], "title": card["title"], "points": card["points"], "footer": card["footer"]}


class EmergencyIn(BaseModel):
    client_id: str = Field(min_length=8, max_length=64)
    created_at: str
    kind: str = "emergency"
    location: dict[str, float] | None = None
    note: str | None = Field(default=None, max_length=1000)


def _recipients(db: Session, household_id: str) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for s in db.scalars(select(Share).where(Share.household_id == household_id, Share.scope == "emergency_card")):
        u = db.get(User, s.grantee_user_id)
        if u:
            text = bool(u.phone) and not notifier.mail_ready()  # texts are only simulated: prefer real email
            out.append({"name": u.name, "role": u.role, "channel": "sms_sim" if text else "email",
                        "address": u.phone if text else u.email})
    from app.features.common import open_case
    from app.models import CaseAssignment

    case = open_case(db, household_id)
    if case:
        for a in db.scalars(select(CaseAssignment).where(CaseAssignment.case_id == case.id)):
            u = db.get(User, a.user_id)
            if u and u.role in ("attorney", "accredited_rep"):
                out.append({"name": u.name, "role": u.role, "channel": "email", "address": u.email})
    return out


def _event_dict(db: Session, e: EmergencyEvent) -> dict[str, Any]:
    log = db.scalars(select(OutboxMessage).where(OutboxMessage.ref == e.id).order_by(OutboxMessage.created_at)).all()
    return {"id": e.id, "client_id": e.client_id, "kind": e.kind, "created_at": as_utc(e.created_at).isoformat(),
            "received_at": as_utc(e.received_at).isoformat(), "status": e.status,
            "deliveries": [{"recipient": m.recipient, "channel": m.channel, "status": m.status,
                            "at": as_utc(m.sent_at or m.created_at).isoformat()} for m in log]}


def _alert_body(db: Session, user: User, e: EmergencyEvent) -> str:
    people = db.scalars(select(Person).where(Person.household_id == user.household_id, Person.relation == "self")).all()
    a_num = mask_a_number(decrypt_str(people[0].a_number_enc)) if people and people[0].a_number_enc else None
    loc = e.location or {}
    where = f"https://maps.google.com/?q={loc['lat']:.5f},{loc['lng']:.5f}" if "lat" in loc and "lng" in loc else "location not shared"
    what = "started an encounter record" if e.kind == "encounter" else "pressed the emergency button"
    return (f"Rootline alert: {user.name} {what} at {as_utc(e.created_at).isoformat(timespec='minutes')}. "
            f"Location: {where}. A-number: {a_num or 'on file with attorney'}. Open Rootline to see the family plan.")


@router.post("/emergency", status_code=201)
def emergency(body: EmergencyIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> Any:
    from fastapi.responses import JSONResponse

    existing = db.scalar(select(EmergencyEvent).where(EmergencyEvent.client_id == body.client_id))
    if existing:
        if existing.household_id != user.household_id:
            raise not_found("alert")
        return JSONResponse(_event_dict(db, existing), status_code=200)
    e = EmergencyEvent(household_id=user.household_id, client_id=body.client_id,
                       kind="encounter" if body.kind == "encounter" else "emergency",
                       created_at=datetime.fromisoformat(body.created_at.replace("Z", "+00:00")),
                       location=body.location, note=body.note)
    db.add(e)
    try:
        db.commit()
    except IntegrityError:
        # A concurrent retry with the same client_id won the race: return that alert, never a 500.
        db.rollback()
        won = db.scalar(select(EmergencyEvent).where(EmergencyEvent.client_id == body.client_id))
        if not won or won.household_id != user.household_id:
            raise not_found("alert") from None
        return JSONResponse(_event_dict(db, won), status_code=200)
    notifier.deliver_emergency(db, e, _recipients(db, user.household_id or ""), _alert_body(db, user, e))
    return _event_dict(db, e)


@router.post("/encounters", status_code=201)
def encounter(body: EmergencyIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> Any:
    body.kind = "encounter"
    return emergency(body, db, user)


@router.get("/emergency/{event_id}/log")
def emergency_log(event_id: str, db: Session = Depends(get_db),
                  user: User = Depends(require("immigrant", "trusted_contact", "accredited_rep", "attorney"))) -> list[dict[str, Any]]:
    e = db.get(EmergencyEvent, event_id)
    if not e:
        raise not_found("alert")
    household_for(db, user, e.household_id, scope="emergency_card" if user.role == "trusted_contact" else None,
                  reason="emergency follow-up")
    return _event_dict(db, e)["deliveries"]


class LocatorIn(BaseModel):
    result: str = Field(pattern="^(not_found|found|moved)$")
    facility: str | None = Field(default=None, max_length=200)
    note: str | None = Field(default=None, max_length=1000)
    household_id: str | None = None


LOC_ROLES = ("immigrant", "trusted_contact", *STAFF)


@router.get("/locator-checks")
def locator_checks(household_id: str | None = None, db: Session = Depends(get_db),
                   user: User = Depends(require(*LOC_ROLES))) -> dict[str, Any]:
    hh = household_for(db, user, household_id, scope="emergency_card" if user.role == "trusted_contact" else None,
                       reason="family search")
    rows = db.scalars(select(LocatorCheck).where(LocatorCheck.household_id == hh.id).order_by(LocatorCheck.checked_at.desc())).all()
    scripts = content("explainers")["facility_scripts"]
    return {"checks": [{"id": r.id, "checked_at": as_utc(r.checked_at).isoformat(), "result": r.result,
                        "facility": r.facility, "note": r.note, "changed": r.changed} for r in rows],
            "locator_url": "https://locator.ice.gov/odls/", "scripts": scripts["en"], "scripts_source": scripts["source_url"],
            "note": "Rootline never checks the locator for you. You check it, then log what you saw here."}


@router.post("/locator-checks", status_code=201)
def log_locator(body: LocatorIn, db: Session = Depends(get_db), user: User = Depends(require(*LOC_ROLES))) -> dict[str, Any]:
    hh = household_for(db, user, body.household_id, scope="emergency_card" if user.role == "trusted_contact" else None,
                       reason="family search")
    prev = db.scalar(select(LocatorCheck).where(LocatorCheck.household_id == hh.id).order_by(LocatorCheck.checked_at.desc()))
    changed = prev is not None and (prev.result, prev.facility) != (body.result, body.facility)
    row = LocatorCheck(household_id=hh.id, checked_by=user.id, result=body.result, facility=body.facility,
                       note=body.note, changed=changed)
    db.add(row)
    db.commit()
    if changed:
        for r in _recipients(db, hh.id):
            if r["role"] in ("attorney", "accredited_rep"):
                notifier.send(db, channel="email", recipient=r["address"], kind="locator_change", ref=row.id,
                              household_id=hh.id,
                              body=f"Rootline: detainee locator result changed to '{body.result}'"
                                   f"{' at ' + body.facility if body.facility else ''}.")
        db.commit()
    return {"id": row.id, "checked_at": as_utc(row.checked_at).isoformat(), "result": row.result,
            "facility": row.facility, "changed": changed, "attorney_notified": changed}


# ---------------- Scam Shield ----------------
class ScamIn(BaseModel):
    text: str | None = Field(default=None, max_length=5000)
    phone: str | None = Field(default=None, max_length=40)
    name: str | None = Field(default=None, max_length=200)


@router.post("/scam-check")
def scam_check(body: ScamIn, user: User = Depends(require("immigrant", "trusted_contact", *STAFF))) -> dict[str, Any]:
    """Verdicts: likely_scam, couldnt_verify, matches_official_listing. There is no 'safe'."""
    text = " ".join(x for x in (body.text, body.phone, body.name) if x)
    if not text.strip():
        raise bad_request("empty", "Paste the message, phone number or name you want to check.", 422)
    reasons = [{"text": f.reason, "key": f.key, "source": {"kind": "official_source", "ref": f.source, "label": f.source}}
               for f in compute.red_flags(text)]
    listings = engine.require("scam", "official_listings").value
    verification: dict[str, Any] = {"searched": False, "matches": [], "available": True}
    if body.name:
        try:
            results = search.search("scam", f'"{body.name}" accredited representative OR attorney OR recognized organization')
            verification["searched"] = True
            name_l = body.name.casefold()
            verification["matches"] = [r for r in results if name_l in (r["title"] + " " + r["content"]).casefold()]
        except ProviderUnavailable:
            verification["available"] = False
    if reasons:
        verdict = "likely_scam"
    elif verification["matches"]:
        verdict = "matches_official_listing"
        reasons = [{"text": "This name appears on an official listing. Check the details match before you pay anyone.",
                    "key": "listing", "source": {"kind": "official_source", "ref": m["url"], "label": m["title"],
                                                  "fetched_at": m["fetched_at"]}} for m in verification["matches"][:3]]
    else:
        verdict = "couldnt_verify"
        reasons = [{"text": "We found no warning signs, but we could not confirm this is real. Check the official lists.",
                    "key": "unverified", "source": {"kind": "official_source", "ref": li["url"], "label": li["name"]}}
                   for li in listings]
    return {"verdict": verdict, "reasons": reasons, "search_available": verification["available"],
            "official_listings": listings}


# ---------------- Filing Pre-flight ----------------
def _norm_name(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z ]", "", s.lower().replace(".", " ")).split().__str__()


def _name_tokens(s: str) -> list[str]:
    return [t for t in re.split(r"[\s.,]+", s) if t]


class PreflightIn(BaseModel):
    form: str = "I-765"
    category: str = "c8_initial"
    signed: bool = False


@router.post("/preflight/{case_id}")
def preflight(case_id: str, body: PreflightIn, db: Session = Depends(get_db),
              user: User = Depends(require("immigrant", *STAFF))) -> dict[str, Any]:
    if user.role == "immigrant":
        from app.models import Case

        case = db.get(Case, case_id)
        if not case or case.household_id != user.household_id:
            raise not_found("case")
    else:
        case = case_for(db, user, case_id, reason="filing pre-flight")
    checks: list[dict[str, Any]] = []

    def rule_check(kind: str, key: str, ok_msg: Any) -> None:
        r = engine.get("filing", key)
        if isinstance(r, StaleRule):
            checks.append({"kind": kind, "status": "check_official", "message": "Check the official page", "rule": r.to_dict()})
        else:
            checks.append({"kind": kind, **ok_msg(r), "rule": r.ref.to_dict()})

    rule_check("edition", f"edition.{body.form}", lambda r: (
        {"status": "check_official", "message": "Use the edition shown on the official form page. We don't store an edition we haven't confirmed."}
        if r.value.get("check_official") else {"status": "pass", "message": f"Edition {r.value['edition']}"}))
    rule_check("fee", f"fee.{body.form}.{body.category}", lambda r: {"status": "pass", "message": f"Fee: ${r.value['usd']}",
                                                                      "value_usd": r.value["usd"]})
    rule_check("signature", f"signature.{body.form}", lambda r: (
        {"status": "pass", "message": "Signed"} if body.signed else {"status": "fix", "message": r.value["note"]}))
    docs = db.scalars(select(Document).where(Document.household_id == case.household_id)).all()
    ev = engine.get("filing", f"evidence.{body.form}.c8")
    if isinstance(ev, StaleRule):
        checks.append({"kind": "evidence", "status": "check_official", "message": "Check the official page", "rule": ev.to_dict()})
    else:
        kinds = {d.kind for d in docs}
        for item in ev.value["items"]:
            have = any(k in kinds for k in item["doc_kinds"])
            status = "pass" if have else ("check" if not item["doc_kinds"] or item.get("optional") else "fix")
            checks.append({"kind": "evidence", "key": item["key"], "status": status, "message": item["label"],
                           "rule": ev.ref.to_dict()})
    # Cross-document consistency: names, dates of birth and A-numbers per person.
    mismatches = []
    by_person: dict[str, list[Document]] = {}
    for d in docs:
        if d.person_id:
            by_person.setdefault(d.person_id, []).append(d)
    for pid, pdocs in by_person.items():
        for fname in ("full_name", "date_of_birth", "a_number"):
            vals = [(d, f["value"]) for d in pdocs for f in (d.fields or []) if f["name"] == fname and f.get("value")]
            for i in range(len(vals)):
                for j in range(i + 1, len(vals)):
                    (d1, v1), (d2, v2) = vals[i], vals[j]
                    if v1 != v2:
                        t1, t2 = _name_tokens(v1), _name_tokens(v2)
                        changed = [a for a, b in zip(t1, t2, strict=False) if a != b] + t1[len(t2):]
                        mismatches.append({
                            "person_id": pid, "field": fname,
                            "left": {"kind": "document", "ref": f"{d1.id}#{fname}", "label": d1.kind.replace("_", " ")},
                            "left_value": v1,
                            "right": {"kind": "document", "ref": f"{d2.id}#{fname}", "label": d2.kind.replace("_", " ")},
                            "right_value": v2, "tokens_changed": changed})
    risks = sum(1 for c in checks if c["status"] == "fix") + len(mismatches)
    return {"form": body.form, "checks": checks, "mismatches": mismatches, "rejection_risks": risks}


# ---------------- Safe Translation Check ----------------
PRONOUNS = {
    "en": {"i": "1s", "me": "1s", "my": "1s", "we": "1p", "us": "1p", "our": "1p", "he": "3s", "she": "3s", "they": "3p"},
    "es": {"yo": "1s", "me": "1s", "mi": "1s", "nosotros": "1p", "nosotras": "1p", "nos": "1p", "nuestro": "1p", "él": "3s",
           "ella": "3s", "ellos": "3p", "ellas": "3p"},
}


NUMBER_WORDS = {
    "once": "1", "twice": "2", "thrice": "3", "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6",
    "seven": "7", "eight": "8", "nine": "9", "ten": "10", "eleven": "11", "twelve": "12", "twenty": "20", "thirty": "30",
    "forty": "40", "fifty": "50", "hundred": "100", "thousand": "1000",
}


def _numbers(s: str) -> list[str]:
    """Whole number tokens, with number words normalised ("twice" -> 2). Compared as tokens, never substrings."""
    digits = re.findall(r"\b\d+(?:[.,:/]\d+)*\b", s)
    words = [NUMBER_WORDS[w] for w in re.findall(r"[a-z]+", s.lower()) if w in NUMBER_WORDS]
    return sorted(digits + words)


def _caps(s: str) -> set[str]:
    return {w for w in re.findall(r"\b[A-Z][a-zA-Z'-]{2,}\b", s)} - {"The", "This", "That", "When", "Then", "They", "There"}


def _pronoun_counts(s: str, lang: str) -> dict[str, int]:
    table = PRONOUNS.get(lang, PRONOUNS["en"])
    counts: dict[str, int] = {}
    for w in re.findall(r"\w+", s.lower()):
        if w in table:
            counts[table[w]] = counts.get(table[w], 0) + 1
    return counts


def translation_flags(source: str, back: str, lang: str = "en") -> list[dict[str, Any]]:
    flags: list[dict[str, Any]] = []
    src_n, back_n = _numbers(source), _numbers(back)
    for n in src_n:
        if src_n.count(n) != back_n.count(n):
            others = [b for b in back_n if b not in src_n]
            flags.append({"kind": "number", "source_token": n, "back_token": others[0] if others else None})
            break
    for d in P.dates(source):
        if d.value not in {x.value for x in P.dates(back)}:
            flags.append({"kind": "date", "source_token": source[d.start:d.end], "back_token": None})
    for name in _caps(source):
        if name not in back:
            flags.append({"kind": "name", "source_token": name, "back_token": None})
    a, b = _pronoun_counts(source, lang), _pronoun_counts(back, lang)
    for person in sorted(set(a) | set(b)):
        if a.get(person, 0) != b.get(person, 0):
            flags.append({"kind": "pronoun", "source_token": person, "back_token": f"{a.get(person, 0)} vs {b.get(person, 0)}"})
    return flags


LANG_NAMES = {"en": "English", "es": "Spanish", "bn": "Bengali", "ht": "Haitian Creole", "ar": "Arabic"}


class TranslationIn(BaseModel):
    text: str = Field(min_length=1, max_length=10000)
    source_locale: str
    target_locale: str
    household_id: str | None = None


def _tr_dict(t: Translation) -> dict[str, Any]:
    return {"id": t.id, "source_locale": t.source_locale, "target_locale": t.target_locale, "source_text": t.source_text,
            "translated_text": t.translated_text, "back_translation": t.back_translation, "flags": t.flags,
            "status": t.status, "signed_by": t.signed_by, "watermark": None if t.status == "signed" else "DRAFT",
            "mode": t.mode}


@router.post("/translations", status_code=201)
def translate(body: TranslationIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant", *STAFF))) -> dict[str, Any]:
    if body.source_locale not in LANG_NAMES or body.target_locale not in LANG_NAMES:
        raise bad_request("bad_locale", "Choose languages from the list.", 422)
    hh = household_for(db, user, body.household_id, reason="translation")

    def run(text: str, src: str, tgt: str) -> str:
        sys = prompt("translate.v1").replace("{source}", LANG_NAMES[src]).replace("{target}", LANG_NAMES[tgt])
        return ai.chat("translate.v1", [{"role": "system", "content": sys}, {"role": "user", "content": text}], timeout=30).strip()

    try:
        forward = run(body.text, body.source_locale, body.target_locale)
        back = run(forward, body.target_locale, body.source_locale)
    except ProviderUnavailable as exc:
        raise unavailable(exc, "Ask a translator to translate it by hand.") from exc
    from app.ai import guard

    if guard.check(forward, role="assistant").blocked:
        raise bad_request("blocked", "We couldn't produce a safe translation. Ask a translator to do it by hand.", 422)
    t = Translation(household_id=hh.id, source_locale=body.source_locale, target_locale=body.target_locale,
                    source_text=body.text, translated_text=forward, back_translation=back,
                    flags=translation_flags(body.text, back, body.source_locale), mode=ai.mode)
    db.add(t)
    db.commit()
    return _tr_dict(t)


class TranscribeIn(BaseModel):
    audio: str = Field(min_length=100, max_length=2_800_000)  # base64 WAV, about 60 s of 16 kHz mono
    locale: str = "en"


@router.post("/transcribe")
def transcribe(body: TranscribeIn, user: User = Depends(require("immigrant", *STAFF))) -> dict[str, Any]:
    """Speech to text for the translation box. The person reads and fixes the text before it is translated."""
    import base64
    import binascii

    try:
        wav = base64.b64decode(body.audio, validate=True)
    except binascii.Error as exc:
        raise bad_request("bad_audio", "We couldn't read that recording. Try again.", 422) from exc
    if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
        raise bad_request("bad_audio", "We couldn't read that recording. Try again.", 422)
    sys = prompt("transcribe.v1").replace("{language}", LANG_NAMES.get(body.locale, "English"))
    try:
        text = ai.chat("transcribe.v1", [{"role": "user", "content": [
            {"type": "text", "text": sys},
            {"type": "input_audio", "input_audio": {"data": body.audio, "format": "wav"}}]}],
            model="audio", timeout=60).strip()
    except ProviderUnavailable as exc:
        raise unavailable(exc, "Type your words instead.") from exc
    if not text:
        raise bad_request("no_speech", "We didn't hear any words. Try again, closer to the microphone.", 422)
    return {"text": text, "mode": ai.mode}


class SignIn(BaseModel):
    translator_name: str = Field(min_length=2, max_length=200)
    attestation: bool


@router.post("/translations/{translation_id}/sign")
def sign_translation(translation_id: str, body: SignIn, db: Session = Depends(get_db),
                     user: User = Depends(require(*STAFF))) -> dict[str, Any]:
    t = db.get(Translation, translation_id)
    if not t:
        raise not_found("translation")
    household_for(db, user, t.household_id, reason="translation review")
    if not body.attestation:
        raise bad_request("attest", "The translator must confirm the translation is complete and accurate.", 422)
    t.status, t.signed_by = "signed", body.translator_name
    db.commit()
    return _tr_dict(t)


# ---------------- Survivor Safe Path ----------------
@router.get("/survivor/screener")
def get_screener(household_id: str = Query(...), db: Session = Depends(get_db),
                 user: User = Depends(require("attorney"))) -> dict[str, Any]:
    hh = household_for(db, user, household_id, reason="confidential screener")
    rows = db.scalars(select(ScreenerResult).where(ScreenerResult.household_id == hh.id)).all()
    return {"results": [{"id": r.id, "created_at": as_utc(r.created_at).isoformat(),
                         "answers": json.loads(decrypt_str(r.answers_enc) or "{}")} for r in rows]}


@router.post("/survivor/screener", status_code=201)
def post_screener(answers: dict[str, Any], db: Session = Depends(get_db),
                  user: User = Depends(require("immigrant", "attorney"))) -> dict[str, Any]:
    hid = user.household_id if user.role == "immigrant" else str(answers.pop("household_id", ""))
    hh = household_for(db, user, hid, reason="confidential screener")
    db.add(ScreenerResult(household_id=hh.id, answers_enc=encrypt_str(json.dumps(answers)[:20000])))
    db.commit()
    return {"stored": True, "visible_to": "your attorney only"}


class EvidenceIn(BaseModel):
    occurred_on: date
    note: str = Field(min_length=1, max_length=5000)


@router.get("/survivor/evidence")
def evidence(household_id: str | None = None, db: Session = Depends(get_db),
             user: User = Depends(require("immigrant", "attorney"))) -> list[dict[str, Any]]:
    hh = household_for(db, user, household_id, reason="evidence log")
    rows = db.scalars(select(EvidenceEntry).where(EvidenceEntry.household_id == hh.id).order_by(EvidenceEntry.occurred_on)).all()
    return [{"id": r.id, "occurred_on": r.occurred_on.isoformat(), "logged_at": as_utc(r.logged_at).isoformat(),
             "note": decrypt_str(r.note_enc)} for r in rows]


@router.post("/survivor/evidence", status_code=201)
def add_evidence(body: EvidenceIn, db: Session = Depends(get_db), user: User = Depends(require("immigrant"))) -> dict[str, Any]:
    e = EvidenceEntry(household_id=user.household_id, occurred_on=body.occurred_on, note_enc=encrypt_str(body.note),
                      logged_at=clock.now())
    db.add(e)
    db.commit()
    return {"id": e.id, "occurred_on": e.occurred_on.isoformat(), "logged_at": as_utc(e.logged_at).isoformat()}
