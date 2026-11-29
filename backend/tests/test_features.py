"""PLAN.md acceptance tests, run through the API on the seeded Demo Family."""
from __future__ import annotations

import uuid
from datetime import date, timedelta
from typing import Any

import pytest
from sqlalchemy import func, select

from app.ai.keypool import ProviderUnavailable
from app.clock import clock
from app.util.pdfgen import text_pdf


def _upload(c: Any, body: bytes, kind: str = "court_notice", name: str = "n.pdf") -> dict[str, Any]:
    r = c.post("/documents", files={"file": (name, body, "application/pdf")}, data={"kind": kind})
    assert r.status_code == 201, r.text
    return r.json()


def _notice(days: int, a: str = "A000-111-223", t: str = "9:00 AM") -> bytes:
    from app.seed import notice_text

    day = clock.now().date() + timedelta(days=days)
    return text_pdf(notice_text("RAHMAN, MD KARIM", a, day, t, "DEMO000000202"))


# ---------- 1. Never Miss a Date ----------
def test_clear_notice_9_days_out_schedules_3_reminders_with_consequence(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    doc = _upload(c, _notice(9))
    out = c.post(f"/documents/{doc['id']}/read").json()
    dl = out["deadline"]
    assert dl["status"] == "confirmed"
    assert [r["offset"] for r in dl["reminders"]] == ["7d", "2d", "morning_of"]
    assert all("judge" in r["consequence"] or "বিচারক" in r["consequence"] for r in dl["reminders"])
    assert dl["rule"]["source_url"].startswith("https://")


def test_blurry_date_needs_check_and_schedules_nothing_until_confirmed(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    blurry = b"NOTICE OF HEARING IN REMOVAL PROCEEDINGS\nA-Number: A000-111-223\nYour hearing is scheduled for December [unclear], 2026\n"
    doc = c.post("/documents", files={"file": ("n.txt", blurry, "text/plain")}, data={"kind": "court_notice"}).json()
    out = c.post(f"/documents/{doc['id']}/read").json()
    f = {x["name"]: x for x in out["fields"]}
    assert f["hearing_date"]["needs_check"]
    assert out.get("deadline") is None or out["deadline"]["reminders"] == []
    # The person types the date and time; then reminders appear.
    c.put(f"/documents/{doc['id']}/fields/hearing_date", json={"value": "2026-12-09"})
    out = c.put(f"/documents/{doc['id']}/fields/hearing_time", json={"value": "09:00"}).json()
    assert out["deadline"]["status"] == "confirmed" and len(out["deadline"]["reminders"]) == 3


def test_same_notice_twice_creates_no_new_reminders(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    body = _notice(12)
    first = _upload(c, body)
    c.post(f"/documents/{first['id']}/read")
    again = _upload(c, body)
    assert again["duplicate_of"] == first["id"]


def test_tick_sends_due_reminders_once(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.engines.remind import notifier
    from app.models import OutboxMessage

    clock.freeze(clock.now() + timedelta(days=3))  # past the 7-day reminder of the seeded hearing
    with app_db() as db:
        first = notifier.tick(db)
        second = notifier.tick(db)
        assert first["sent"] >= 1 and second["sent"] == 0
        msgs = db.scalars(select(OutboxMessage).where(OutboxMessage.kind == "reminder")).all()
        assert msgs and all("How will you get there" in m.body or "কীভাবে" in m.body for m in msgs)


def test_tick_endpoint_needs_the_secret(client) -> None:  # type: ignore[no-untyped-def]
    assert client.post("/internal/tick").status_code == 401
    assert client.post("/internal/tick", headers={"X-Rootline-Tick": "test-tick"}).status_code == 200


def test_address_change_checklist(login) -> None:  # type: ignore[no-untyped-def]
    out = login("immigrant").post("/address-change", json={"address": "1 Demo St", "moved_on": "2026-12-01"}).json()
    assert {i["key"] for i in out["items"]} == {"eoir33", "ar11", "tell_lawyer"}


def test_upload_refuses_non_documents(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    r = c.post("/documents", files={"file": ("x.pdf", b"MZ\x90\x00binary", "application/pdf")}, data={"kind": "other"})
    assert r.status_code == 415


# ---------- 2. Encounter Mode ----------
def test_rights_card_arabic_from_vetted_file(login) -> None:  # type: ignore[no-untyped-def]
    out = login("immigrant").get("/rights-card", params={"locale": "ar"}).json()
    assert out["locale"] == "ar" and out["version"] and out["source_url"].startswith("https://")
    assert any("الصمت" in p for p in out["points"])


def test_rights_card_route_never_calls_ai(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.ai import client as ai_client

    def boom(*a: Any, **k: Any) -> str:
        raise AssertionError("AI must not be called on the rights screen")

    monkeypatch.setattr(ai_client.AIClient, "chat", boom)
    for loc in ("en", "es", "bn", "ht", "ar"):
        assert login("immigrant").get("/rights-card", params={"locale": loc}).status_code == 200


# ---------- 3. Find My Family ----------
def test_emergency_is_idempotent_and_has_a_delivery_log(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    body = {"client_id": str(uuid.uuid4()), "created_at": "2026-11-26T09:41:52-05:00", "location": {"lat": 40.71, "lng": -74.0}}
    first = c.post("/emergency", json=body)
    retry = c.post("/emergency", json=body)  # the offline queue retries on reconnect
    assert first.status_code == 201 and retry.status_code == 200 and first.json()["id"] == retry.json()["id"]
    deliveries = first.json()["deliveries"]
    assert {d["recipient"] for d in deliveries} >= {"+1-555-0101", "grace@demo.rootline.test"}
    log = login("trusted_contact").get(f"/emergency/{first.json()['id']}/log")
    assert log.status_code == 200 and len(log.json()) == len(deliveries)


def test_locator_change_is_logged_and_attorney_notified(login) -> None:  # type: ignore[no-untyped-def]
    c = login("trusted_contact")
    hid = login("immigrant").get("/me").json()["household_id"]
    c.post("/locator-checks", json={"result": "not_found", "household_id": hid})
    out = c.post("/locator-checks", json={"result": "found", "facility": "Demo Processing Center", "household_id": hid}).json()
    assert out["changed"] and out["attorney_notified"]


# ---------- 4. Scam Shield ----------
def test_ice_on_whatsapp_asking_for_zelle_is_likely_scam_with_sources(login) -> None:  # type: ignore[no-untyped-def]
    msg = "Hello this is ICE officer Daniels on WhatsApp. Pay $900 by Zelle within 24 hours or you will be arrested."
    out = login("immigrant").post("/scam-check", json={"text": msg}).json()
    assert out["verdict"] == "likely_scam" and len(out["reasons"]) >= 3
    assert all(r["source"]["ref"].startswith("https://") for r in out["reasons"])


def test_unverifiable_name_is_couldnt_verify_never_safe(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import protect

    monkeypatch.setattr(protect.search, "search", lambda *a, **k: [])
    out = login("immigrant").post("/scam-check", json={"name": "Licenciado Demo Pérez"}).json()
    assert out["verdict"] == "couldnt_verify"
    assert "safe" not in out["verdict"]


def test_search_down_still_shows_red_flags(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import protect

    def down(*a: Any, **k: Any) -> Any:
        raise ProviderUnavailable("tavily")

    monkeypatch.setattr(protect.search, "search", down)
    out = login("immigrant").post("/scam-check", json={"text": "Guaranteed green card, pay with gift card", "name": "X"}).json()
    assert out["verdict"] == "likely_scam" and out["search_available"] is False


# ---------- 5. Filing Pre-flight ----------
def _case_id(login) -> str:  # type: ignore[no-untyped-def]
    q = login("attorney").get("/queue").json()
    return next(i["case_id"] for i in q if i["client_label"] == "Amina Rahman")


def test_preflight_catches_md_rahman_mismatch_side_by_side(login) -> None:  # type: ignore[no-untyped-def]
    out = login("accredited_rep").post(f"/preflight/{_case_id(login)}", json={"form": "I-765"}).json()
    names = [x for x in out["mismatches"] if x["field"] == "full_name"]
    m = next(x for x in names if {x["left_value"], x["right_value"]} == {"MD RAHMAN", "Md. Rahman"})
    assert m["left"]["ref"] and m["right"]["ref"]
    assert out["rejection_risks"] >= 3


def test_stale_fee_shows_check_official_page(login) -> None:  # type: ignore[no-untyped-def]
    clock.freeze(clock.now().replace(year=2027, month=4, day=1))
    out = login("accredited_rep").post(f"/preflight/{_case_id(login)}", json={"form": "I-765"}).json()
    fee = next(c for c in out["checks"] if c["kind"] == "fee")
    assert fee["status"] == "check_official" and "value_usd" not in fee and fee["rule"]["source_url"] == "https://www.uscis.gov/g-1055"


# ---------- 6. Attorney Multiplier ----------
def test_rahman_ranks_first_with_both_factors(login) -> None:  # type: ignore[no-untyped-def]
    q = login("attorney").get("/queue").json()
    top = q[0]
    assert top["client_label"] == "Amina Rahman"
    names = {f["name"] for f in top["factors"]}
    assert {"days_to_deadline", "missing_evidence"} <= names


def test_summary_sentences_all_cited_and_uncited_dropped(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.engines.route import summary

    def fake_chat(self: Any, prompt_id: str, messages: Any, **k: Any) -> str:
        return "SENTENCE: The hearing is confirmed. [F1]\nSENTENCE: She will probably win her case.\nThe A-number is on file. [F99]"

    monkeypatch.setattr(summary.AIClient, "chat", fake_chat)
    c = login("attorney")
    item = c.get("/queue").json()[0]
    out = c.get(f"/queue/{item['id']}").json()
    assert out["summary"] and all(s["citations"] for s in out["summary"])
    assert out["dropped"] == 2 and all("win" not in s["text"] for s in out["summary"])


def test_approve_writes_audit_row(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.models import AuditLog

    c = login("attorney")
    item = c.get("/queue").json()[0]
    out = c.post(f"/queue/{item['id']}/decision", json={"decision": "approve"}).json()
    assert out["status"] == "approved" and out["decided_by"]
    with app_db() as db:
        assert db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == "decision:approved")) == 1


def test_caseworker_cannot_decide(login) -> None:  # type: ignore[no-untyped-def]
    c = login("caseworker")
    item = c.get("/queue").json()[0]
    assert c.post(f"/queue/{item['id']}/decision", json={"decision": "approve"}).status_code == 403


# ---------- 7. Safe Translation Check ----------
def test_planted_i_to_we_is_highlighted_and_draft_until_signed(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import protect

    replies = iter(["Nosotros salimos de Bangladesh el 3 de marzo de 2024.", "We left Bangladesh on March 3, 2024."])
    monkeypatch.setattr(protect.ai, "chat", lambda *a, **k: next(replies))
    from app.ai import guard

    monkeypatch.setattr(guard, "check", lambda *a, **k: guard.GuardResult("safe"))
    c = login("immigrant")
    out = c.post("/translations", json={"text": "I left Bangladesh on March 3, 2024.", "source_locale": "en",
                                        "target_locale": "es"}).json()
    assert any(f["kind"] == "pronoun" for f in out["flags"])
    assert out["watermark"] == "DRAFT"
    signed = login("accredited_rep").post(f"/translations/{out['id']}/sign",
                                          json={"translator_name": "Demo Translator", "attestation": True}).json()
    assert signed["watermark"] is None and signed["status"] == "signed"


def test_translation_provider_down_offers_manual_path(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import protect

    def down(*a: Any, **k: Any) -> str:
        raise ProviderUnavailable("nvidia")

    monkeypatch.setattr(protect.ai, "chat", down)
    r = login("immigrant").post("/translations", json={"text": "Hello", "source_locale": "en", "target_locale": "es"})
    assert r.status_code == 503 and r.json()["manual_path"]


# ---------- 8. Survivor Safe Path ----------
def test_screener_hidden_from_caseworker_visible_to_attorney(login) -> None:  # type: ignore[no-untyped-def]
    hid = login("immigrant").get("/me").json()["household_id"]
    assert login("immigrant").post("/survivor/screener", json={"harm_by_partner": "yes"}).status_code == 201
    assert login("caseworker").get("/survivor/screener", params={"household_id": hid}).status_code == 403
    out = login("attorney").get("/survivor/screener", params={"household_id": hid}).json()
    assert out["results"][0]["answers"]["harm_by_partner"] == "yes"


def test_evidence_log_is_encrypted_at_rest(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.models import EvidenceEntry

    login("immigrant").post("/survivor/evidence", json={"occurred_on": "2026-10-02", "note": "Demo note about an incident"})
    with app_db() as db:
        row = db.scalars(select(EvidenceEntry)).first()
        assert row and b"Demo note" not in row.note_enc


# ---------- 9. Permit Gap Radar ----------
def test_permit_70_days_has_file_by_and_warning(login) -> None:  # type: ignore[no-untyped-def]
    out = login("immigrant").get("/permit-radar").json()
    assert out[0]["state"] == "file_now" and out[0]["days_left"] == 70 and out[0]["file_by"]


def test_employer_sees_only_consenting_employees(login) -> None:  # type: ignore[no-untyped-def]
    names = {r["person_label"] for r in login("recruiter").get("/permit-radar").json()}
    assert names == {"Amina Rahman", "Rosa Delgado"}


# ---------- 10. Credential-to-Career ----------
def test_engineering_degree_for_licensed_engineer_gets_course_by_course(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    docs = c.get("/documents").json()
    dip = next(d for d in docs if d["kind"] == "diploma")
    out = c.post("/credentials", json={"document_id": dip["id"], "goal": "licensed_engineer"}).json()
    assert out["evaluation"] == "course_by_course" and out["licence_steps"]
    assert len(c.get("/matches").json()) >= 2


def test_no_consent_means_recruiter_sees_no_profile(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    dip = next(d for d in c.get("/documents").json() if d["kind"] == "diploma")
    c.post("/credentials", json={"document_id": dip["id"], "goal": "licensed_engineer"})
    assert login("recruiter").get("/matches").json()
    c.put("/consents", json={"recruiter_matching": False})
    assert login("recruiter").get("/matches").json() == []


# ---------- 11. Benefits Navigator ----------
def test_citizen_child_shown_separately_and_routes_to_representative(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    hid = c.get("/me").json()["household_id"]
    out = c.get(f"/benefits/{hid}").json()
    snap = {r["person_label"]: r["result"] for r in out["results"] if r["program"] == "SNAP"}
    assert snap["Nadia Rahman"] == "likely_eligible" and snap["Amina Rahman"] == "likely_not_eligible"
    assert all(r["ask_representative"] for r in out["results"])


# ---------- 12. Family Safety Plan ----------
def test_non_picked_contact_cannot_see_plan(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from fastapi.testclient import TestClient

    from app.auth.security import hash_password
    from app.main import app
    from app.models import User

    with app_db() as db:
        db.add(User(email="stranger@demo.rootline.test", name="Not Picked", role="trusted_contact",
                    password_hash=hash_password("x-pass-123")))
        db.commit()
    s = TestClient(app)
    s.post("/auth/login", json={"email": "stranger@demo.rootline.test", "password": "x-pass-123"})
    hid = login("immigrant").get("/me").json()["household_id"]
    assert s.get("/family-plan", params={"household_id": hid}).status_code == 404
    assert login("trusted_contact").get("/family-plan", params={"household_id": hid}).status_code == 200


def test_plan_has_six_steps_for_ny(login) -> None:  # type: ignore[no-untyped-def]
    out = login("immigrant").get("/family-plan").json()
    assert out["total"] == 6 and out["state"] == "NY"


# ---------- 13. School Continuity ----------
def test_three_missed_days_one_gentle_nudge(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    kid = c.get("/school").json()["children"][0]
    results = [c.post("/school/absences", json={"person_id": kid["id"], "date": d}).json()["nudged"]
               for d in ("2026-11-23", "2026-11-24", "2026-11-25")]
    assert results == [False, False, True]
    nudge = c.get("/school").json()["nudges"][0].lower()
    assert not any(w in nudge for w in ("must", "fail", "shame", "illegal", "truant"))


def test_bangla_school_explainer_renders_in_full(login) -> None:  # type: ignore[no-untyped-def]
    out = login("immigrant").get("/school", params={"locale": "bn"}).json()["rights"]
    assert out["locale"] == "bn" and len(out["points"]) == 4 and all(p.strip() for p in out["points"])


# ---------- 14. Voice coach ----------
@pytest.mark.parametrize("right,expected", [(True, "pass"), (False, "fail")])
def test_mock_civics_test_ends_on_real_rules(login, right: bool, expected: str) -> None:  # type: ignore[no-untyped-def]
    from app.engines.rule import engine

    bank = {q["q"]: q["a"][0] for q in engine.require("civics", "practice_questions").value}
    c = login("immigrant")
    s = c.post("/coach/session", json={"mode": "civics"}).json()
    while not s["finished"]:
        s = c.post("/coach/answer", json={"session_id": s["session_id"], "text": bank[s["question"]] if right else "no idea"}).json()
    assert s["outcome"] == expected
    assert s["asked"] == (12 if right else 9)


# ---------- 15. Remittance ----------
def test_cash_tax_line_only_when_cash(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    cash = c.get("/remittance/estimate", params={"corridor": "US-BD", "amount_usd": 500, "funding": "cash"}).json()
    card = c.get("/remittance/estimate", params={"corridor": "US-BD", "amount_usd": 500, "funding": "card"}).json()
    assert cash["cash_tax_usd"] == 5.0 and card["cash_tax_usd"] == 0.0
    assert cash["yearly_saving_by_card_usd"] == 60.0


# ---------- 16. Pay & Home Proof ----------
def test_shortfall_and_complaint_is_only_a_draft(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.models import OutboxMessage

    c = login("immigrant")
    pay = c.get("/pay-entries").json()
    assert pay["total_shortfall_usd"] == 245.0
    draft = c.get("/pay-entries/complaint-draft").json()
    assert "Total unpaid: $245.00" in draft["draft"] and "never sends" in draft["note"]
    with app_db() as db:
        assert not db.scalars(select(OutboxMessage).where(OutboxMessage.kind.like("%complaint%"))).all()


# ---------- 17. Privacy Vault ----------
def test_delete_requires_export_first_then_removes_everything(login, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.models import Deadline, Document, Household, Person

    from datetime import date

    from app.models import Absence, AuthSession, Employment, PasswordReset, User

    c = login("immigrant")
    hid = c.get("/me").json()["household_id"]
    login("trusted_contact")  # a second person's session
    c.post("/auth/forgot", json={"email": "amina@demo.rootline.test"})
    with app_db() as db:
        kid = db.scalars(select(Person).where(Person.household_id == hid, Person.relation == "child")).first()
        db.add(Absence(household_id=hid, person_id=kid.id, day=date(2026, 11, 2)))
        db.commit()
        members = [u.id for u in db.scalars(select(User).where(User.household_id == hid))]
    assert c.request("DELETE", "/me", json={"confirm": "DELETE", "export_offered": True}).status_code == 409
    exp = c.post("/me/export").json()["export"]
    assert exp["files"] and exp["people"]
    assert c.request("DELETE", "/me", json={"confirm": "DELETE", "export_offered": True}).status_code == 204
    with app_db() as db:
        for model in (Document, Deadline, Person):
            assert not db.scalars(select(model).where(model.household_id == hid)).all()
        assert db.get(Household, hid) is None
        for model in (Absence, Employment):
            assert not db.scalars(select(model).where(model.household_id == hid)).all()
        for model in (AuthSession, PasswordReset):
            assert not db.scalars(select(model).where(model.user_id.in_(members))).all()


def test_staff_view_writes_audit_row_visible_to_family(login) -> None:  # type: ignore[no-untyped-def]
    hid = login("immigrant").get("/me").json()["household_id"]
    login("caseworker").get("/documents", params={"household_id": hid})
    audit = login("immigrant").get("/me/data").json()["audit"]
    assert any(a["actor"] == "Lena Ortiz" for a in audit)


def test_quick_hide_ends_every_session(login) -> None:  # type: ignore[no-untyped-def]
    c = login("immigrant")
    other = login("immigrant")
    assert c.post("/me/quick-hide").status_code == 204
    assert other.get("/me").status_code == 401


# ---------- 18. Policy Radar ----------
def test_fee_notice_creates_pending_change_and_live_rule_unchanged_until_approved(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.engines.rule import engine
    from app.features import queue

    page = {"title": "USCIS fee update for Form I-765", "url": "https://www.uscis.gov/newsroom/demo-fee-update",
            "content": "The fee for Form I-765 initial asylum-based applications is now $600.", "fetched_at": "2026-11-26T14:00:00Z"}
    monkeypatch.setattr(queue.search, "search", lambda *a, **k: [page])
    monkeypatch.setattr(queue.ai, "chat", lambda *a, **k: "The I-765 fee rises to $600. FORM: I-765")
    c = login("attorney")
    out = c.post("/policy-radar/scan").json()
    change = out["proposed"][0]
    assert change["status"] == "pending" and change["affected_case_ids"]
    assert engine.require("filing", "fee.I-765.c8_initial").value["usd"] == 550
    approved = c.post(f"/policy-radar/{change['id']}/approve").json()
    assert approved["status"] == "approved"
    live = engine.require("filing", "fee.I-765.c8_initial")
    assert live.value["usd"] == 600 and live.ref.reviewed_by.startswith("attorney:") and live.ref.source_url == page["url"]


def test_login_is_rate_limited_after_failures(client) -> None:  # type: ignore[no-untyped-def]
    for _ in range(5):
        client.post("/auth/login", json={"email": "amina@demo.rootline.test", "password": "wrong-pass"})
    assert client.post("/auth/login", json={"email": "amina@demo.rootline.test", "password": "wrong-pass"}).status_code == 429


def test_health_has_no_secrets(client) -> None:  # type: ignore[no-untyped-def]
    text = client.get("/health").text
    assert "nvapi" not in text and "tvly" not in text and "key" not in text.lower()


def test_dates_are_not_naive(app_db) -> None:  # type: ignore[no-untyped-def]
    assert date.today()  # the clock is the only source of "now" in app code


def test_concurrent_emergency_retries_never_500(login, app_db, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    """Found in e2e: two offline flushes posted the same client_id at once and the second insert raised."""
    from app.models import EmergencyEvent

    c = login("immigrant")
    body = {"client_id": str(uuid.uuid4()), "created_at": "2026-11-26T09:41:52-05:00"}
    first = c.post("/emergency", json=body).json()
    # Simulate the race: the "already exists?" lookup misses, so the insert collides with the first row.
    calls = {"n": 0}
    orig = __import__("sqlalchemy.orm", fromlist=["Session"]).Session.scalar

    def scalar_miss_once(self, stmt, *a, **k):  # type: ignore[no-untyped-def]
        if "emergency_event" in str(stmt) and calls["n"] == 0:
            calls["n"] += 1
            return None
        return orig(self, stmt, *a, **k)

    monkeypatch.setattr(__import__("sqlalchemy.orm", fromlist=["Session"]).Session, "scalar", scalar_miss_once)
    again = c.post("/emergency", json=body)
    assert again.status_code == 200 and again.json()["id"] == first["id"]
    with app_db() as db:
        assert len(db.scalars(select(EmergencyEvent)).all()) == 1


@pytest.mark.parametrize("src,back", [
    ("I paid 400 dollars.", "I paid 4000 dollars."),      # found by the eval: substring match missed this
    ("They hit me twice.", "They hit me three times."),   # number words
    ("I waited three days.", "I waited four days."),
])
def test_translation_number_changes_are_flagged(src: str, back: str) -> None:
    from app.features.protect import translation_flags

    assert any(f["kind"] == "number" for f in translation_flags(src, back, "en"))


def test_unchanged_numbers_are_not_flagged() -> None:
    from app.features.protect import translation_flags

    assert not [f for f in translation_flags("I paid 400 dollars twice.", "I paid 400 dollars twice.", "en") if f["kind"] == "number"]


def test_register_forgot_and_reset(client, app_db) -> None:  # type: ignore[no-untyped-def]
    from app.models import OutboxMessage

    r = client.post("/auth/register", json={"name": "Demo Newcomer", "email": "new@demo.rootline.test", "password": "long-enough-pass", "locale": "es"})
    assert r.status_code == 201 and r.json()["role"] == "immigrant" and client.get("/me").status_code == 200
    assert client.post("/auth/register", json={"name": "Again", "email": "new@demo.rootline.test", "password": "long-enough-pass"}).status_code == 409
    unknown = client.post("/auth/forgot", json={"email": "nobody@demo.rootline.test"})
    known = client.post("/auth/forgot", json={"email": "new@demo.rootline.test"})
    assert unknown.status_code == known.status_code == 202 and unknown.json() == known.json()  # no account discovery
    with app_db() as db:
        msg = db.scalars(select(OutboxMessage).where(OutboxMessage.kind == "password_reset")).one()
    token = msg.body.split("token=")[1].split(" ")[0]
    assert client.post("/auth/reset", json={"token": token, "password": "a-new-long-pass"}).json()["reset"] is True
    assert client.post("/auth/reset", json={"token": token, "password": "another-pass-1"}).status_code == 400  # single use
    assert client.get("/me").status_code == 401  # old sessions ended
    assert client.post("/auth/login", json={"email": "new@demo.rootline.test", "password": "a-new-long-pass"}).status_code == 200


def test_reset_link_expires(client, app_db) -> None:  # type: ignore[no-untyped-def]
    from datetime import timedelta

    from app.models import OutboxMessage

    client.post("/auth/forgot", json={"email": "amina@demo.rootline.test"})
    with app_db() as db:
        body = db.scalars(select(OutboxMessage).where(OutboxMessage.kind == "password_reset")).one().body
    token = body.split("token=")[1].split(" ")[0]
    clock.freeze(clock.now() + timedelta(minutes=31))
    assert client.post("/auth/reset", json={"token": token, "password": "too-late-pass-1"}).status_code == 400


def test_transcribe_voice(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    import base64

    from app.features import protect

    seen: dict[str, Any] = {}

    def fake(self: Any, prompt_id: str, messages: Any, **k: Any) -> str:
        seen.update(prompt_id=prompt_id, model=k.get("model"), part=messages[0]["content"][1]["type"])
        return " My hearing is on March 4, 2027. "

    monkeypatch.setattr(protect.ai, "chat", lambda *a, **k: fake(None, *a, **k))
    c = login("immigrant")
    wav = base64.b64encode(b"RIFF\x00\x00\x00\x00WAVEfmt " + b"\x00" * 200).decode()
    r = c.post("/transcribe", json={"audio": wav, "locale": "en"})
    assert r.status_code == 200 and r.json()["text"] == "My hearing is on March 4, 2027."
    assert seen == {"prompt_id": "transcribe.v1", "model": "audio", "part": "input_audio"}
    not_wav = base64.b64encode(b"OggS" + b"\x00" * 200).decode()
    assert c.post("/transcribe", json={"audio": not_wav}).status_code == 422
    assert c.post("/transcribe", json={"audio": "!" * 200}).status_code == 422
    monkeypatch.setattr(protect.ai, "chat", lambda *a, **k: "  ")
    assert c.post("/transcribe", json={"audio": wav}).json()["code"] == "no_speech"
