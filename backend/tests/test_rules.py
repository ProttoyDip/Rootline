"""RULE: table-driven tests for every rules file, including review_by boundaries."""
from __future__ import annotations

from datetime import UTC, date, datetime

import pytest
import yaml

from app.engines.rule import compute, engine
from app.engines.rule.engine import RULES_DIR, Rule, StaleRule

REQUIRED = {"value", "source_url", "effective_from", "review_by", "reviewed_by"}


@pytest.mark.parametrize("path", sorted(RULES_DIR.glob("*.yaml")), ids=lambda p: p.name)
def test_every_row_has_source_dates_and_reviewer(path) -> None:  # type: ignore[no-untyped-def]
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert data["rows"], path
    for key, row in data["rows"].items():
        assert REQUIRED <= set(row), f"{path.name}:{key} missing {REQUIRED - set(row)}"
        assert str(row["source_url"]).startswith("https://"), key


@pytest.mark.parametrize("today,stale", [
    (date(2027, 6, 29), False),  # day before review_by
    (date(2027, 6, 30), False),  # day of review_by
    (date(2027, 7, 1), True),    # day after: stale
])
def test_review_by_boundary(today: date, stale: bool) -> None:
    r = engine.get("deadlines", "hearing_reminders", today=today)
    assert isinstance(r, StaleRule) is stale


def test_not_yet_effective_is_stale() -> None:
    assert isinstance(engine.get("money", "remittance.cash_tax", today=date(2025, 12, 31)), StaleRule)
    assert isinstance(engine.get("money", "remittance.cash_tax", today=date(2026, 1, 1)), Rule)


def test_stale_fee_shows_check_official_not_a_number() -> None:
    r = engine.get("filing", "fee.I-765.c8_initial", today=date(2027, 4, 1))
    assert isinstance(r, StaleRule)
    d = r.to_dict()
    assert d["message"] == "Check the official source" and d["source_url"] == "https://www.uscis.gov/g-1055"
    assert "usd" not in d


def test_override_wins_and_keeps_source_and_reviewer() -> None:
    engine.set_override("filing", "fee.I-765.c8_initial", {
        "value": {"usd": 600}, "source_url": "https://www.uscis.gov/g-1055", "effective_from": "2026-11-01",
        "review_by": "2027-12-31", "reviewed_by": "attorney:grace", "version": "2"})
    try:
        r = engine.get("filing", "fee.I-765.c8_initial")
        assert isinstance(r, Rule) and r.value["usd"] == 600 and r.ref.reviewed_by == "attorney:grace"
    finally:
        engine.clear_overrides()


# ---------- Reminders ----------
def test_hearing_9_days_out_gets_three_reminders() -> None:
    now = datetime(2026, 11, 26, 14, 0, tzinfo=UTC)
    due = datetime(2026, 12, 5, 13, 30, tzinfo=UTC)  # 8:30 AM New York
    planned, rule = compute.reminder_schedule(due, "America/New_York", now)
    assert [p.offset for p in planned] == ["7d", "2d", "morning_of"]
    assert planned[0].send_at == datetime(2026, 11, 28, 14, 0, tzinfo=UTC)  # 9:00 AM EST
    assert planned[2].send_at == datetime(2026, 12, 5, 12, 0, tzinfo=UTC)   # 7:00 AM EST
    assert rule.ref.source_url.startswith("https://")


def test_reminders_in_the_past_are_skipped() -> None:
    now = datetime(2026, 12, 4, 12, 0, tzinfo=UTC)
    due = datetime(2026, 12, 5, 13, 30, tzinfo=UTC)
    planned, _ = compute.reminder_schedule(due, "America/New_York", now)
    assert [p.offset for p in planned] == ["morning_of"]


def test_reminder_across_dst_change_keeps_local_time() -> None:
    now = datetime(2026, 10, 20, 12, 0, tzinfo=UTC)
    due = datetime(2026, 11, 3, 14, 0, tzinfo=UTC)  # 9:00 AM EST (after Nov 1 DST end)
    planned, _ = compute.reminder_schedule(due, "America/New_York", now)
    seven = planned[0].send_at.astimezone(__import__("zoneinfo").ZoneInfo("America/New_York"))
    assert seven.hour == 9 and seven.date() == date(2026, 10, 27)


@pytest.mark.parametrize("locale", ["en", "es", "bn", "ht", "ar"])
def test_consequence_line_in_every_locale(locale: str) -> None:
    assert len(compute.consequence("hearing", locale)) > 20


def test_address_change_checklist_dates() -> None:
    out = compute.address_change_checklist(date(2026, 12, 1))
    due = {i["key"]: i["due_on"] for i in out["items"]}
    assert due["eoir33"] == "2026-12-06" and due["ar11"] == "2026-12-11"


# ---------- Permit Gap Radar ----------
@pytest.mark.parametrize("days_left,state", [(200, "ok"), (181, "ok"), (180, "file_now"), (70, "file_now"), (-1, "expired")])
def test_permit_states(days_left: int, state: str) -> None:
    today = date(2026, 11, 26)
    out = compute.permit_status(date.fromordinal(today.toordinal() + days_left), today)
    assert out["state"] == state


def test_permit_70_days_gives_file_by_and_warning() -> None:
    out = compute.permit_status(date(2027, 2, 4), date(2026, 11, 26))
    assert out["state"] == "file_now" and out["file_by"] == "2026-08-08" and out["days_left"] == 70


# ---------- Civics ----------
def test_civics_12_correct_passes_and_ends() -> None:
    assert compute.civics_outcome(correct=12, wrong=0, asked=12) == "pass"
    assert compute.civics_outcome(correct=11, wrong=0, asked=11) is None


def test_civics_9_wrong_fails_and_ends() -> None:
    assert compute.civics_outcome(correct=3, wrong=9, asked=12) == "fail"
    assert compute.civics_outcome(correct=3, wrong=8, asked=11) is None


def test_civics_answer_matching_is_forgiving_but_not_loose() -> None:
    assert compute.civics_check("The Constitution.", ["constitution", "the constitution"])
    assert compute.civics_check("  NINE ", ["9", "nine"])
    assert not compute.civics_check("eight", ["9", "nine"])


def test_naturalization_date_and_trips() -> None:
    out = compute.naturalization_date(date(2022, 3, 1), False, [(date(2024, 1, 1), date(2024, 8, 1))])
    assert out["earliest_file_on"] == "2026-12-01"
    assert out["long_trips"] and out["ask_representative"] is True


# ---------- Money ----------
def test_cash_500_shows_5_dollar_tax() -> None:
    out = compute.remittance(500, "cash", "US-BD")
    assert out["cash_tax_usd"] == 5.0 and out["saving_by_card_usd"] == 5.0


@pytest.mark.parametrize("funding", ["card", "bank"])
def test_card_or_bank_has_no_tax_line(funding: str) -> None:
    assert compute.remittance(500, funding, "US-MX")["cash_tax_usd"] == 0.0


def test_example_quotes_are_marked_examples() -> None:
    out = compute.remittance(200, "card", "US-HT")
    assert out["providers"] and all(p["example"] for p in out["providers"])


def test_yearly_saving() -> None:
    assert compute.yearly_saving(300, 12) == 36.0


def test_40_hours_below_minimum_shows_shortfall_with_source() -> None:
    out = compute.wage_check(40, 560.0, "NY", "nyc")
    assert out["shortfall_usd"] == 120.0 and out["rule"]["source_url"] == "https://dol.ny.gov/minimum-wage-0"


def test_paid_at_or_above_minimum_has_no_shortfall() -> None:
    assert compute.wage_check(40, 680.0, "NY", "nyc")["shortfall_usd"] == 0.0


# ---------- Benefits ----------
def test_citizen_child_in_mixed_status_household_shown_separately() -> None:
    parent = compute.benefits_for({"id": "p1", "name": "Amina", "status_category": "asylum_pending", "relation": "self"})
    child = compute.benefits_for({"id": "c1", "name": "Nadia", "status_category": "us_citizen", "relation": "child", "age": 9})
    snap = {r["person_id"]: r["result"] for r in parent + child if r["program"] == "SNAP"}
    assert snap == {"p1": "likely_not_eligible", "c1": "likely_eligible"}
    assert all(r["ask_representative"] for r in parent + child)
    assert all(r["rule"]["source_url"].startswith("https://") for r in parent + child)


# ---------- Scam red flags ----------
def test_ice_on_whatsapp_asking_for_zelle_has_three_flags() -> None:
    msg = "This is ICE agent Brown on WhatsApp. Pay $800 by Zelle within 24 hours or you will be arrested."
    keys = {f.key for f in compute.red_flags(msg)}
    assert {"odd_payment", "agency_on_messaging", "threat"} <= keys


def test_spanish_notario_guarantee() -> None:
    keys = {f.key for f in compute.red_flags("Notario con residencia garantizada, pague con tarjeta de regalo")}
    assert {"notario", "guaranteed_result", "odd_payment"} <= keys


def test_plain_message_has_no_flags() -> None:
    assert compute.red_flags("Your appointment at the legal clinic is on Tuesday at 10.") == []


def test_whatsapp_alone_is_not_a_flag() -> None:
    assert compute.red_flags("Call me on WhatsApp about dinner") == []


# ---------- School ----------
def test_nudge_after_three_missed_days_once() -> None:
    days = [date(2026, 11, 23), date(2026, 11, 24), date(2026, 11, 25)]
    start = compute.should_nudge(days, None)
    assert start == date(2026, 11, 23)
    assert compute.should_nudge(days, start) is None
    assert compute.should_nudge(days[:2], None) is None


def test_friday_to_monday_counts_as_consecutive() -> None:
    assert compute.should_nudge([date(2026, 11, 19), date(2026, 11, 20), date(2026, 11, 23)], None) == date(2026, 11, 19)


def test_family_plan_differs_by_state() -> None:
    ny, nj = compute.family_plan_steps("NY"), compute.family_plan_steps("NJ")
    assert isinstance(ny, Rule) and isinstance(nj, Rule)
    assert ny.value["steps"][2]["label"] != nj.value["steps"][2]["label"]


def test_civics_short_answer_inside_a_phrase() -> None:
    """Found by the eval: 'six years' must match the accepted answer 'six'."""
    assert compute.civics_check("six years", ["6", "six"])
    assert not compute.civics_check("sixteen", ["6", "six"])
