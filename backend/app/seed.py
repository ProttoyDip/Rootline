"""Seed the Demo Family, Demo Legal Clinic and Demo Employer (PLAN.md, Review decisions).

Everything here is invented. A-numbers use the A000 prefix and receipt numbers the DEMO prefix.
Run: python -m app.seed          (prints the demo password; set DEMO_PASSWORD to choose one)
"""
from __future__ import annotations

import hashlib
import os
import secrets
import sys
from datetime import date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.auth.security import hash_password
from app.clock import clock
from app.db import Base, SessionLocal, engine
from app.engines.remind import notifier
from app.engines.rule import engine as rules
from app.models import (
    Case,
    CaseAssignment,
    Deadline,
    Document,
    Employment,
    Household,
    JobListing,
    Org,
    PayEntry,
    Person,
    PlanItem,
    Share,
    User,
)
from app.vault.crypto import encrypt, encrypt_str

NY = ZoneInfo("America/New_York")
DOMAIN = "demo.rootline.test"


def notice_text(name: str, a_number: str, when: date, at: str, receipt: str) -> str:
    return (
        "UNITED STATES DEPARTMENT OF JUSTICE\nEXECUTIVE OFFICE FOR IMMIGRATION REVIEW\nDemo Immigration Court, New York\n"
        "NOTICE OF HEARING IN REMOVAL PROCEEDINGS\n"
        f"Name: {name}\nA-Number: {a_number}\n"
        f"Your master calendar hearing is scheduled for {when.strftime('%B')} {when.day}, {when.year} at {at}\n"
        "at Demo Immigration Court, 26 Demo Plaza, New York, NY.\n"
        f"Receipt: {receipt}\nTHIS IS DEMO DATA. NOT A REAL NOTICE.\n"
    )


def _field(name: str, value: str, quote: str | None = None) -> dict[str, Any]:
    return {"name": name, "value": value, "confidence": 0.97, "needs_check": False, "reason": None,
            "source_span": {"text": quote or value, "page": 1}, "confirmed_by": None}


def _doc(db: Session, hh: Household, person: Person | None, kind: str, filename: str, body: bytes, fields: list[dict[str, Any]],
         by: str) -> Document:
    d = Document(household_id=hh.id, person_id=person.id if person else None, kind=kind, filename=filename,
                 mime="application/pdf" if body.startswith(b"%PDF") else "text/plain", blob_enc=encrypt(body),
                 content_hash=hashlib.sha256(body).hexdigest(), status="read", fields=fields, read_mode="seed", uploaded_by=by)
    db.add(d)
    db.flush()
    return d


def _user(db: Session, email: str, name: str, role: str, pw: str, **kw: Any) -> User:
    u = User(email=f"{email}@{DOMAIN}", name=name, role=role, password_hash=pw, **kw)
    db.add(u)
    db.flush()
    return u


def _deadline(db: Session, hh: Household, case: Case | None, title: str, due: datetime, place: str, doc: Document | None,
              kind: str = "hearing") -> Deadline:
    r = rules.require("deadlines", "hearing_reminders")
    d = Deadline(household_id=hh.id, case_id=case.id if case else None, kind=kind, title=title, due_at=due, place=place,
                 status="confirmed", rule_id=r.ref.rule_id, rule_version=r.ref.version, source_url=r.ref.source_url,
                 source_document_id=doc.id if doc else None, timezone="America/New_York")
    db.add(d)
    db.flush()
    return d


def at_local(day: date, hh: int, mm: int) -> datetime:
    return datetime.combine(day, time(hh, mm), tzinfo=NY).astimezone(ZoneInfo("UTC"))


def seed(db: Session, password: str) -> dict[str, Any]:
    from app.util.pdfgen import text_pdf

    today = clock.now().astimezone(NY).date()
    pw = hash_password(password)

    clinic = Org(name="Demo Legal Clinic", kind="legal_clinic")
    employer = Org(name="Harbourview Logistics (demo)", kind="employer")
    db.add_all([clinic, employer])
    db.flush()

    # ---------- The Rahman household ----------
    rahman = Household(name="Rahman household", state="NY", consent_recruiter=True, consent_permit_share=True,
                       employer_org_id=employer.id)
    db.add(rahman)
    db.flush()
    amina_p = Person(household_id=rahman.id, full_name="Amina Rahman", relation="self", birth_date=date(1990, 4, 12),
                     status_category="asylum_pending", a_number_enc=encrypt_str("A000-111-222"))
    karim_p = Person(household_id=rahman.id, full_name="Md. Karim Rahman", relation="spouse", birth_date=date(1986, 9, 1),
                     status_category="asylum_pending", a_number_enc=encrypt_str("A000-111-223"))
    nadia = Person(household_id=rahman.id, full_name="Nadia Rahman", relation="child",
                   birth_date=today.replace(year=today.year - 9) - timedelta(days=40), status_category="us_citizen")
    sami = Person(household_id=rahman.id, full_name="Sami Rahman", relation="child",
                  birth_date=today.replace(year=today.year - 6) - timedelta(days=100), status_category="us_citizen")
    db.add_all([amina_p, karim_p, nadia, sami])
    db.flush()

    amina = _user(db, "amina", "Amina Rahman", "immigrant", pw, locale="bn", household_id=rahman.id, phone="+1-555-0100")
    farida = _user(db, "farida", "Farida Hossain", "trusted_contact", pw, locale="en", phone="+1-555-0101")
    carlos = _user(db, "carlos", "Carlos Mendoza", "accredited_rep", pw, locale="es", org_id=clinic.id)
    grace = _user(db, "grace", "Grace Okafor", "attorney", pw, locale="en", org_id=clinic.id)
    lena = _user(db, "lena", "Lena Ortiz", "caseworker", pw, locale="en", org_id=clinic.id)
    _user(db, "jordan", "Jordan Lee", "recruiter", pw, locale="en", org_id=employer.id)
    _user(db, "admin", "Rootline Admin", "admin", pw, locale="en")
    db.add_all([Share(household_id=rahman.id, grantee_user_id=farida.id, scope=s) for s in ("family_plan", "emergency_card")])

    case = Case(household_id=rahman.id, org_id=clinic.id, kind="asylum", client_label="Amina Rahman", language="bn",
                missing_evidence=["country-conditions exhibit"])
    db.add(case)
    db.flush()
    db.add_all([CaseAssignment(case_id=case.id, user_id=u.id) for u in (carlos, grace, lena)])

    hearing_day = today + timedelta(days=9)
    notice = _doc(db, rahman, amina_p, "court_notice", "hearing-notice-amina.pdf",
                  text_pdf(notice_text("RAHMAN, AMINA", "A000-111-222", hearing_day, "8:30 AM", "DEMO000000101")),
                  [_field("hearing_date", hearing_day.isoformat(), f"{hearing_day.strftime('%B')} {hearing_day.day}, {hearing_day.year}"),
                   _field("hearing_time", "08:30", "8:30 AM"), _field("court", "Demo Immigration Court, New York"),
                   _field("a_number", "A000-111-222", "A-Number: A000-111-222"), _field("receipt_number", "DEMO000000101")],
                  amina.id)
    _doc(db, rahman, amina_p, "uscis_notice", "asylum-receipt.txt",
         b"I-797C RECEIPT NOTICE (DEMO)\nForm I-589\nReceipt Number: DEMO000000077\nReceived Date: March 12, 2026\n"
         b"Applicant: RAHMAN, AMINA  A000-111-222\n",
         [_field("receipt_number", "DEMO000000077"), _field("a_number", "A000-111-222")], amina.id)
    _doc(db, rahman, karim_p, "passport", "passport-karim.txt",
         b"PASSPORT (DEMO)\nName: MD RAHMAN\nDate of Birth: 01 SEP 1986\nPassport No.: DEMO0000123\n",
         [_field("full_name", "MD RAHMAN", "Name: MD RAHMAN"), _field("date_of_birth", "1986-09-01")], amina.id)
    _doc(db, rahman, karim_p, "birth_certificate", "birth-certificate-karim.txt",
         b"BIRTH CERTIFICATE (DEMO, ENGLISH TRANSLATION)\nName: Md. Rahman\nDate of Birth: September 1, 1986\n",
         [_field("full_name", "Md. Rahman", "Name: Md. Rahman"), _field("date_of_birth", "1986-09-01")], amina.id)
    permit_end = today + timedelta(days=70)
    _doc(db, rahman, amina_p, "work_permit", "work-permit-amina.txt",
         f"EMPLOYMENT AUTHORIZATION DOCUMENT (DEMO)\nName: RAHMAN, AMINA\nCategory: C08\nCard Expires: {permit_end.isoformat()}\n".encode(),
         [_field("full_name", "RAHMAN, AMINA"), _field("category", "C08"), _field("expiry_date", permit_end.isoformat())], amina.id)
    _doc(db, rahman, amina_p, "diploma", "diploma-amina.txt",
         b"DIPLOMA (DEMO)\nName: Amina Rahman\nDegree: Bachelor of Science\nField: Civil Engineering\nUniversity: Demo University of Engineering, Bangladesh\n",
         [_field("full_name", "Amina Rahman"), _field("degree", "Bachelor of Science"), _field("field_of_study", "Civil Engineering"),
          _field("institution", "Demo University of Engineering"), _field("country", "Bangladesh")], amina.id)
    dl = _deadline(db, rahman, case, "Court hearing", at_local(hearing_day, 8, 30), "Demo Immigration Court, New York", notice)
    db.commit()
    notifier.schedule_reminders(db, dl, amina.locale)

    db.add_all([PlanItem(household_id=rahman.id, key="contacts", done=True, value="Farida Hossain +1-555-0101; Carlos Mendoza (clinic)"),
                PlanItem(household_id=rahman.id, key="caregiver", done=True, value="Farida Hossain"),
                PlanItem(household_id=rahman.id, key="school_pickup", done=False, value="Farida Hossain")])
    monday = today - timedelta(days=today.weekday())
    db.add_all([PayEntry(household_id=rahman.id, week_of=monday - timedelta(weeks=3), hours=40, paid_usd=560),
                PayEntry(household_id=rahman.id, week_of=monday - timedelta(weeks=2), hours=40, paid_usd=680),
                PayEntry(household_id=rahman.id, week_of=monday - timedelta(weeks=1), hours=45, paid_usd=640)])

    # ---------- Other clinic cases (invented) ----------
    others = [
        ("Jean-Baptiste Pierre", "ht", True, 31, [], "removal_defense"),
        ("Lucía Hernández", "es", False, 16, ["proof of prior work permit"], "work_permit"),
        ("Omar Haddad", "ar", False, 38, [], "family_petition"),
        ("Mei Lin", "en", False, 74, [], "naturalization"),
        ("Rosa Delgado", "es", False, 52, [], "work_permit"),
        ("Kwame Mensah", "en", False, 27, ["passport copy"], "asylum"),
        ("Ali Hassan", "ar", False, 61, [], "asylum"),
        ("Marie-Claire Joseph", "ht", False, 19, [], "tps"),
        ("Diego Ramírez", "es", True, 88, [], "removal_defense"),
        ("Fatima Noor", "en", False, 45, ["translation of birth certificate"], "asylum"),
        ("Sophie Laurent", "en", False, 120, [], "naturalization"),
    ]
    for name, lang, detained, days, missing, kind in others:
        hh = Household(name=f"{name.split()[-1]} household", state="NY", consent_permit_share=name in ("Rosa Delgado",))
        db.add(hh)
        db.flush()
        c = Case(household_id=hh.id, org_id=clinic.id, kind=kind, client_label=name, language=lang, detained=detained,
                 missing_evidence=missing)
        db.add(c)
        db.flush()
        db.add_all([CaseAssignment(case_id=c.id, user_id=u.id) for u in (carlos, grace, lena)])
        _deadline(db, hh, c, "Court hearing" if kind in ("removal_defense", "asylum", "tps") else "USCIS appointment",
                  at_local(today + timedelta(days=days), 9, 0), "Demo Immigration Court, New York", None)
        if name in ("Rosa Delgado", "Kwame Mensah", "Ali Hassan"):
            db.add(Employment(org_id=employer.id, household_id=hh.id, person_label=name, permit_category="C08",
                              permit_expires=today + timedelta(days={"Rosa Delgado": 150, "Kwame Mensah": 40, "Ali Hassan": 95}[name])))
    db.add(Employment(org_id=employer.id, household_id=rahman.id, person_label="Amina Rahman", permit_category="C08",
                      permit_expires=permit_end))
    db.add_all([JobListing(org_id=employer.id, title="Junior civil engineer (engineer in training)", field="engineering", state="NY", needs_license=False),
                JobListing(org_id=employer.id, title="Site engineer, warehouse expansion", field="engineering", state="NY", needs_license=False),
                JobListing(org_id=employer.id, title="Operations coordinator", field="operations", state="NY"),
                JobListing(org_id=employer.id, title="Forklift operator", field="logistics", state="NY")])
    db.commit()
    return {"users": [u for u in ("amina", "farida", "carlos", "grace", "lena", "jordan", "admin")], "domain": DOMAIN}


def main() -> None:
    from app.db import init_db

    password = os.environ.get("DEMO_PASSWORD") or secrets.token_urlsafe(9)
    if "--reset" in sys.argv:
        Base.metadata.drop_all(engine)
    init_db()
    with SessionLocal() as db:
        if db.query(User).count():
            print("Database already has users. Run with --reset to start over.")
            return
        out = seed(db, password)
    print("Seeded the Demo Family, Demo Legal Clinic and Demo Employer (invented data).")
    print(f"Demo password for every account: {password}")
    for u in out["users"]:
        print(f"  {u}@{out['domain']}")


if __name__ == "__main__":
    main()
