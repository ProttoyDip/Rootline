"""Regex first (ecc:regex-vs-llm-structured-text): A-numbers, receipt numbers, dates, times, courts."""
from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, time

A_NUMBER = re.compile(r"\bA[\s#:-]*(\d{3})[\s-]?(\d{3})[\s-]?(\d{3})\b|\bA[\s#:-]*(\d{8})\b")
RECEIPT = re.compile(r"\b((?:IOE|MSC|EAC|WAC|LIN|SRC|NBC|YSC)\s?\d{10}|DEMO\s?\d{9})\b")
RECEIPT_FULL = re.compile(r"^(?:[A-Z]{3}\d{10}|DEMO\d{9})$")
A_NUMBER_FULL = re.compile(r"^A\d{3}-\d{3}-\d{3}$")
REPEAT_RUN = re.compile(r"(\d)\1{4,}")
TIME = re.compile(r"\b(\d{1,2})[:.](\d{2})\s*([AaPp])\.?\s*[Mm]\.?", re.I)
COURT = re.compile(r"([A-Z][A-Za-z .'-]{2,60}?Immigration Court)")

MONTHS = {m: i + 1 for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"])}
MONTHS.update({k[:3]: v for k, v in list(MONTHS.items())})
MONTHS.update({"sept": 9})
MESES = {m: i + 1 for i, m in enumerate(
    ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"])}

DATE_EN = re.compile(r"\b(" + "|".join(sorted(MONTHS, key=len, reverse=True)) + r")\.?\s+(\d{1,2}),?\s+(\d{4})\b", re.I)
DATE_ES = re.compile(r"\b(\d{1,2})\s+de\s+(" + "|".join(MESES) + r")\s+de\s+(\d{4})\b", re.I)
DATE_NUM = re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b")
DATE_ISO = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")

HEARING_WORDS = re.compile(r"hearing|audiencia|scheduled|programad|appear|comparecer", re.I)
BIOMETRICS_WORDS = re.compile(r"biometric|fingerprint|asc appointment|huellas", re.I)


@dataclass(frozen=True)
class Found:
    value: str
    start: int
    end: int


def format_problem(name: str, value: str) -> str | None:
    """Rule-based guards that two readers agreeing can't replace (found live: an extra zero in a long run)."""
    if name == "receipt_number" and not RECEIPT_FULL.match(value):
        return "bad_format"
    if name == "a_number" and not A_NUMBER_FULL.match(value):
        return "bad_format"
    if name in {"receipt_number", "a_number", "document_number"} and REPEAT_RUN.search(value):
        return "repeated_digits"
    return None


def a_numbers(text: str) -> list[Found]:
    out = []
    for m in A_NUMBER.finditer(text):
        digits = "".join(g for g in m.groups() if g)
        digits = digits.zfill(9)
        out.append(Found(f"A{digits[:3]}-{digits[3:6]}-{digits[6:]}", m.start(), m.end()))
    return out


def receipts(text: str) -> list[Found]:
    return [Found(m.group(1).replace(" ", ""), m.start(), m.end()) for m in RECEIPT.finditer(text)]


def dates(text: str) -> list[Found]:
    out: list[Found] = []
    for m in DATE_EN.finditer(text):
        d = _safe(int(m.group(3)), MONTHS[m.group(1).lower().rstrip(".")], int(m.group(2)))
        if d:
            out.append(Found(d.isoformat(), m.start(), m.end()))
    for m in DATE_ES.finditer(text):
        d = _safe(int(m.group(3)), MESES[m.group(2).lower()], int(m.group(1)))
        if d:
            out.append(Found(d.isoformat(), m.start(), m.end()))
    for m in DATE_NUM.finditer(text):  # US order: month/day/year
        d = _safe(int(m.group(3)), int(m.group(1)), int(m.group(2)))
        if d:
            out.append(Found(d.isoformat(), m.start(), m.end()))
    for m in DATE_ISO.finditer(text):
        d = _safe(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        if d:
            out.append(Found(d.isoformat(), m.start(), m.end()))
    return sorted(out, key=lambda f: f.start)


def times(text: str) -> list[Found]:
    out = []
    for m in TIME.finditer(text):
        h, mi, ap = int(m.group(1)), int(m.group(2)), m.group(3).lower()
        if not (1 <= h <= 12 and 0 <= mi < 60):
            continue
        h = (h % 12) + (12 if ap == "p" else 0)
        out.append(Found(time(h, mi).isoformat(timespec="minutes"), m.start(), m.end()))
    return out


def courts(text: str) -> list[Found]:
    return [Found(m.group(1).strip(), m.start(), m.end()) for m in COURT.finditer(text)]


def _safe(y: int, mo: int, d: int) -> date | None:
    try:
        return date(y, mo, d)
    except ValueError:
        return None


def nearest(items: list[Found], anchor: re.Pattern[str], text: str, window: int = 220) -> list[Found]:
    """Items within `window` characters after an anchor word, closest first."""
    anchors = [m.start() for m in anchor.finditer(text)]
    scored = []
    for f in items:
        dists = [f.start - a for a in anchors if 0 <= f.start - a <= window]
        if dists:
            scored.append((min(dists), f))
    return [f for _, f in sorted(scored, key=lambda x: x[0])]


def notice_kind(text: str) -> str:
    if re.search(r"notice of (?:initial |master |individual )?(?:calendar )?hearing|aviso de audiencia", text, re.I):
        return "hearing"
    if BIOMETRICS_WORDS.search(text):
        return "biometrics"
    if re.search(r"receipt notice|I-797", text, re.I):
        return "receipt"
    return "other"
