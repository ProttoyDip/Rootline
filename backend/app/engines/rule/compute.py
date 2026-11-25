"""Pure rule computations. Inputs in, results with their RuleRef out. No I/O beyond reading rules."""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from app.engines.rule import engine
from app.engines.rule.engine import Rule, StaleRule

UTC = ZoneInfo("UTC")


# ---------- Never Miss a Date ----------
@dataclass
class PlannedReminder:
    offset: str
    send_at: datetime  # UTC


def reminder_schedule(due_at: datetime, tz: str, now: datetime) -> tuple[list[PlannedReminder], Rule]:
    """7 days, 2 days and the morning of, in the person's time zone. Past send times are skipped."""
    rule = engine.require("deadlines", "hearing_reminders")
    zone = ZoneInfo(tz)
    local_due = due_at.astimezone(zone)
    out: list[PlannedReminder] = []
    for o in rule.value["offsets"]:
        hh, mm = (int(x) for x in o["at"].split(":"))
        day = local_due.date() - timedelta(days=int(o["days_before"]))
        local_send = datetime.combine(day, time(hh, mm), tzinfo=zone)
        if o["offset"] == "morning_of" and local_send >= local_due:
            local_send = local_due - timedelta(hours=2)
        send = local_send.astimezone(UTC)
        if send > now:
            out.append(PlannedReminder(o["offset"], send))
    return out, rule


def consequence(kind: str, locale: str) -> str:
    key = "biometrics_consequence" if kind == "biometrics" else "hearing_consequence"
    texts = engine.require("deadlines", key).value
    return str(texts.get(locale) or texts["en"])


def address_change_checklist(moved_on: date) -> dict[str, Any]:
    rule = engine.require("deadlines", "address_change")
    items = [{"key": s["key"], "form": s["form"], "due_on": (moved_on + timedelta(days=s["days"])).isoformat(),
              "url": s["url"]} for s in rule.value["steps"]]
    return {"items": items, "rule": rule.ref.to_dict()}


# ---------- Permit Gap Radar ----------
def permit_status(expires: date, today: date) -> dict[str, Any]:
    r = engine.get("deadlines", "ead_renewal")
    if isinstance(r, StaleRule):
        return {"expires_on": expires.isoformat(), "file_by": None, "state": "check_official", "rule": r.to_dict()}
    window = int(r.value["earliest_days_before_expiry"])
    earliest = expires - timedelta(days=window)
    days_left = (expires - today).days
    if days_left < 0:
        state = "expired"
    elif today >= earliest:
        state = "file_now"
    else:
        state = "ok"
    return {"expires_on": expires.isoformat(), "earliest_file_on": earliest.isoformat(), "file_by": earliest.isoformat(),
            "days_left": days_left, "state": state, "rule": r.ref.to_dict()}


# ---------- Civics ----------
def civics_outcome(correct: int, wrong: int, asked: int) -> str | None:
    rules = engine.require("civics", "test_rules").value
    if correct >= rules["pass_at"]:
        return "pass"
    if wrong >= rules["fail_at_wrong"]:
        return "fail"
    if asked >= rules["asked"]:
        return "pass" if correct >= rules["pass_at"] else "fail"
    return None


def normalise_answer(text: str) -> str:
    t = unicodedata.normalize("NFKC", text).lower().strip()
    t = re.sub(r"[^\w\s'.,-]", "", t)
    return re.sub(r"\s+", " ", t).strip(" .")


def civics_check(answer: str, accepted: list[str]) -> bool:
    a = normalise_answer(answer)
    return any(a == normalise_answer(x) or re.search(rf"\b{re.escape(normalise_answer(x))}\b", a) is not None for x in accepted)


def naturalization_date(resident_since: date, married_to_citizen: bool, trips: list[tuple[date, date]]) -> dict[str, Any]:
    rule = engine.require("civics", "naturalization")
    v = rule.value
    years = v["years_lpr_married_citizen"] if married_to_citizen else v["years_lpr"]
    try:
        anniversary = resident_since.replace(year=resident_since.year + years)
    except ValueError:  # Feb 29
        anniversary = resident_since.replace(year=resident_since.year + years, day=28)
    earliest = anniversary - timedelta(days=v["early_filing_days"])
    days_abroad = sum(max(0, (back - left).days - 1) for left, back in trips)
    long_trips = [(a.isoformat(), b.isoformat()) for a, b in trips if (b - a).days >= v["long_trip_days"]]
    return {"earliest_file_on": earliest.isoformat(), "years_required": years, "days_abroad": days_abroad,
            "long_trips": long_trips, "ask_representative": bool(long_trips), "rule": rule.ref.to_dict()}


# ---------- Remittance ----------
def remittance(amount_usd: float, funding: str, corridor: str) -> dict[str, Any]:
    tax_rule = engine.get("money", "remittance.cash_tax")
    quotes_rule = engine.get("money", "remittance.example_quotes")
    if isinstance(tax_rule, StaleRule):
        return {"stale": tax_rule.to_dict()}
    rate = float(tax_rule.value["rate"]) if funding in tax_rule.value["applies_to"] else 0.0
    tax = round(amount_usd * rate, 2)
    providers = []
    if isinstance(quotes_rule, Rule):
        for q in quotes_rule.value.get(corridor, []):
            fx_cost = round(amount_usd * float(q["fx_margin_pct"]) / 100, 2)
            providers.append({"name": q["provider"], "fee_usd": q["fee_usd"], "fx_margin_pct": q["fx_margin_pct"],
                              "fx_cost_usd": fx_cost, "total_cost_usd": round(q["fee_usd"] + fx_cost + tax, 2),
                              "example": True, "source_url": quotes_rule.ref.source_url,
                              "price_date": quotes_rule.ref.effective_from})
    return {"corridor": corridor, "amount_usd": amount_usd, "funding": funding, "cash_tax_usd": tax,
            "tax_rule": tax_rule.ref.to_dict(), "providers": providers,
            "saving_by_card_usd": round(amount_usd * float(tax_rule.value["rate"]), 2) if funding == "cash" else 0.0}


def yearly_saving(amount_usd: float, times_per_year: int) -> float:
    rule = engine.require("money", "remittance.cash_tax")
    return round(amount_usd * float(rule.value["rate"]) * times_per_year, 2)


# ---------- Pay ----------
def wage_check(hours: float, paid_usd: float, state: str, region: str) -> dict[str, Any]:
    r = engine.get("money", f"min_wage.{state}.{region}")
    if isinstance(r, StaleRule):
        return {"stale": r.to_dict()}
    owed = round(hours * float(r.value["usd_per_hour"]), 2)
    shortfall = round(max(0.0, owed - paid_usd), 2)
    return {"hours": hours, "paid_usd": paid_usd, "min_wage": r.value["usd_per_hour"], "region": r.value["region"],
            "owed_at_min_usd": owed, "shortfall_usd": shortfall, "rule": r.ref.to_dict()}


# ---------- Benefits ----------
def benefits_for(person: dict[str, Any], state: str = "NY") -> list[dict[str, Any]]:
    r = engine.get("family", f"benefits.{state}")
    if isinstance(r, StaleRule):
        return [{"person_id": person["id"], "program": "all", "result": "ask_representative",
                 "rule": r.to_dict(), "ask_representative": True}]
    sources = r.extra.get("sources", {})
    status = person["status_category"]
    out = []
    for program in ("SNAP", "Medicaid/CHIP"):
        table = r.value[program]
        result = table.get(status, table["other"])
        out.append({"person_id": person["id"], "person_label": person["name"], "program": program, "result": result,
                    "rule": {**r.ref.to_dict(), "source_url": sources.get(program, r.ref.source_url)},
                    "ask_representative": True})
    wic = r.value["WIC"]
    age = person.get("age")
    wic_result = "likely_eligible" if (age is not None and age <= wic["child_max_age"]) else "likely_not_eligible"
    if person.get("relation") != "child":
        wic_result = "ask_representative"
    out.append({"person_id": person["id"], "person_label": person["name"], "program": "WIC", "result": wic_result,
                "rule": {**r.ref.to_dict(), "source_url": sources.get("WIC", r.ref.source_url)},
                "note": wic["rule"], "ask_representative": True})
    return out


# ---------- Scam Shield (rules part) ----------
@dataclass
class Flag:
    key: str
    reason: str
    source: str
    matched: list[str] = field(default_factory=list)


def _norm(text: str) -> str:
    return unicodedata.normalize("NFKC", text).casefold()


def red_flags(text: str) -> list[Flag]:
    rule = engine.require("scam", "red_flags")
    t = _norm(text)
    words = set(re.findall(r"\w+", t))
    flags: list[Flag] = []
    for f in rule.value:
        hits = [p for p in f["patterns"] if _norm(p) in t]
        if not hits:
            continue
        if "agency_words" in f:
            agency = [a for a in f["agency_words"] if (_norm(a) in words if a.isascii() and len(a) <= 4 else _norm(a) in t)]
            if not agency:
                continue
            hits += agency
        flags.append(Flag(f["key"], f["reason"], f["source"], hits))
    return flags


# ---------- Family plan / school ----------
def family_plan_steps(state: str) -> Rule | StaleRule:
    return engine.get("family", f"plan.{state}")


def should_nudge(absent_days: list[date], already_nudged_for: date | None) -> date | None:
    """Return the streak start if a gentle nudge is due: N consecutive school days missed, one nudge per streak."""
    n = int(engine.require("family", "school.nudge").value["missed_days"])
    days = sorted(set(absent_days))
    if len(days) < n:
        return None
    streak_start = days[-1]
    count = 1
    for prev, cur in zip(reversed(days[:-1]), reversed(days[1:]), strict=False):
        gap = (cur - prev).days
        if gap == 1 or (gap == 3 and prev.weekday() == 4):  # Friday to Monday counts as consecutive
            count += 1
            streak_start = prev
        else:
            break
    if count >= n and streak_start != already_nudged_for:
        return streak_start
    return None
