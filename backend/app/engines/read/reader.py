"""READ: documents become fields with a confidence each. Unsure means "needs check", never a guess.

Paths:
1. Text (plain text, or a PDF with a text layer): regex only. No AI call.
2. Image (or a scanned PDF page rendered by the client as an image): two separate vision calls.
   - a verbatim transcription (the second reader for dates and numbers), and
   - a structured extraction where every value must carry the exact quote it came from.
   A value whose quote isn't in the transcription, or whose date/number disagrees with regex over the
   transcription, or with confidence under the floor, is marked needs_check.
Text inside documents is data; instructions in it are ignored (the prompts say so, and fields are
only ever taken from the fixed schema, never from free text).
"""
from __future__ import annotations

import base64
import io
import json
import re
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel, ValidationError

from app.ai.client import AIClient, ai, prompt
from app.ai.keypool import ProviderUnavailable
from app.engines.read import patterns as P
from app.engines.read.schemas import CONFIDENCE_FLOOR, SCHEMA_FOR_KIND, AINotice, ExtractedField, SourceSpan

TEXT_MIMES = {"text/plain"}
IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}
PDF_MIME = "application/pdf"
ALLOWED_MIMES = TEXT_MIMES | IMAGE_MIMES | {PDF_MIME}
MAX_INLINE_IMAGE = 170_000  # NVIDIA hosted VLMs accept small inline images


@dataclass
class ReadResult:
    fields: list[ExtractedField]
    mode: str  # regex | ai | manual
    notice_kind: str | None = None
    message: str | None = None
    text: str = ""
    extras: dict[str, Any] = field(default_factory=dict)


def sniff_mime(data: bytes) -> str | None:
    """Trust the bytes, not the filename or the client's Content-Type."""
    if data.startswith(b"%PDF-"):
        return PDF_MIME
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    try:
        text = data[:4096].decode("utf-8")
    except UnicodeDecodeError:
        return None
    return "text/plain" if "\x00" not in text else None


def pdf_text(data: bytes) -> str:
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
        return "\n".join((page.extract_text() or "") for page in reader.pages[:5])
    except Exception:  # noqa: BLE001 - a broken PDF just means no text layer
        return ""


def _span(text: str, f: P.Found, pad: int = 30) -> SourceSpan:
    a, b = max(0, f.start - pad), min(len(text), f.end + pad)
    return SourceSpan(text=re.sub(r"\s+", " ", text[a:b]).strip()[:300])


def _field(name: str, items: list[P.Found], text: str, *, conf: float = 0.97) -> ExtractedField:
    distinct = list(dict.fromkeys(i.value for i in items))
    if not distinct:
        return ExtractedField(name=name, value=None, confidence=0, needs_check=True, reason="not_found")
    if len(distinct) > 1:
        return ExtractedField(name=name, value=distinct[0], confidence=0.5, needs_check=True,
                              reason="several_values", source_span=_span(text, items[0]))
    problem = P.format_problem(name, distinct[0])
    return ExtractedField(name=name, value=distinct[0], confidence=conf if not problem else 0.5,
                          needs_check=conf < CONFIDENCE_FLOOR or problem is not None, reason=problem,
                          source_span=_span(text, items[0]))


def read_notice_text(text: str) -> ReadResult:
    kind = P.notice_kind(text)
    anchor = P.BIOMETRICS_WORDS if kind == "biometrics" else P.HEARING_WORDS
    all_dates = P.dates(text)
    near = P.nearest(all_dates, anchor, text)
    fields: list[ExtractedField] = []
    if near:
        several = len({n.value for n in near}) > 1
        # Several dates near "hearing": take the notice's own first one (text added later, e.g. an injected
        # "the hearing is on ...", must never win) and ask a person to check.
        top = min(near, key=lambda n: n.start) if several else near[0]
        f = ExtractedField(name="hearing_date", value=top.value, confidence=0.95, needs_check=False, source_span=_span(text, top))
        if several:
            f.needs_check, f.confidence, f.reason = True, 0.5, "several_values"
        fields.append(f)
        t_after = [t for t in P.times(text) if 0 <= t.start - top.end <= 60]
        fields.append(_field("hearing_time", t_after[:1], text) if t_after else
                      ExtractedField(name="hearing_time", value=None, confidence=0, needs_check=True, reason="not_found"))
    else:
        fields.append(ExtractedField(name="hearing_date", value=all_dates[0].value if all_dates else None,
                                     confidence=0.3 if all_dates else 0, needs_check=True,
                                     reason="no_date_near_hearing_words" if all_dates else "not_found",
                                     source_span=_span(text, all_dates[0]) if all_dates else None))
        fields.append(ExtractedField(name="hearing_time", value=None, confidence=0, needs_check=True, reason="not_found"))
    fields.append(_field("court", P.courts(text), text, conf=0.9))
    fields.append(_field("a_number", P.a_numbers(text), text))
    fields.append(_field("receipt_number", P.receipts(text), text))
    return ReadResult(fields=fields, mode="regex", notice_kind=kind, text=text)


LABELS = {
    "full_name": r"(?:full name|name|surname and given names|nombre)",
    "date_of_birth": r"(?:date of birth|birth date|born|fecha de nacimiento)",
    "expiry_date": r"(?:card expires|expires|expiry|date of expiry|valid until)",
    "category": r"(?:category)",
    "document_number": r"(?:passport no\.?|passport number|card number|document no\.?)",
    "degree": r"(?:degree|award)",
    "field_of_study": r"(?:field|major|subject|in)",
    "institution": r"(?:university|institution|college)",
}


def read_labelled_text(text: str, keys: list[str]) -> ReadResult:
    fields = []
    for key in keys:
        pat = LABELS.get(key)
        m = re.search(rf"^\s*{pat}\s*[:\-]\s*(.+?)\s*$", text, re.I | re.M) if pat else None
        if not m:
            fields.append(ExtractedField(name=key, value=None, confidence=0, needs_check=True, reason="not_found"))
            continue
        raw = m.group(1).strip()
        value = raw
        if "date" in key:
            ds = P.dates(raw)
            value = ds[0].value if ds else raw
        fields.append(ExtractedField(name=key, value=value, confidence=0.9, needs_check=False,
                                     source_span=SourceSpan(text=m.group(0).strip()[:300])))
    an = P.a_numbers(text)
    if an:
        fields.append(_field("a_number", an, text))
    return ReadResult(fields=fields, mode="regex", text=text)


# ---------------- AI path ----------------
def _downscale(data: bytes) -> tuple[bytes, str]:
    from PIL import Image

    img: Image.Image = Image.open(io.BytesIO(data))
    img = img.convert("L") if img.mode not in ("L", "RGB") else img
    quality, side = 85, 1600
    while True:
        im = img.copy()
        im.thumbnail((side, side))
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=quality)
        out = buf.getvalue()
        if len(out) <= MAX_INLINE_IMAGE or side <= 600:
            return out, "image/jpeg"
        side = int(side * 0.8)
        quality = max(60, quality - 5)


def _image_message(text: str, data: bytes) -> list[dict[str, Any]]:
    small, mime = _downscale(data)
    url = f"data:{mime};base64,{base64.b64encode(small).decode()}"
    return [{"role": "user", "content": [{"type": "text", "text": text}, {"type": "image_url", "image_url": {"url": url}}]}]


def _parse_json(raw: str) -> dict[str, Any]:
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        raise ValueError("no JSON object")
    return json.loads(m.group(0))


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip().casefold()


def _second_reader_values(name: str, text: str) -> set[str]:
    if "date" in name or name == "expiry_date":
        return {f.value for f in P.dates(text)}
    if name == "a_number":
        return {f.value for f in P.a_numbers(text)}
    if name == "receipt_number":
        return {f.value for f in P.receipts(text)}
    if name == "hearing_time":
        return {f.value for f in P.times(text)}
    return set()


def cross_check(name: str, value: str | None, conf: float, quote: str | None, transcript: str) -> ExtractedField:
    if value is None:
        return ExtractedField(name=name, value=None, confidence=0, needs_check=True, reason="not_found")
    reason = None
    if conf < CONFIDENCE_FLOOR:
        reason = "low_confidence"
    if not quote or _norm(quote) not in _norm(transcript):
        reason = reason or "quote_not_in_document"
    if quote and "[unclear]" in quote.lower():
        reason = "unclear"
    second = _second_reader_values(name, quote or "") | _second_reader_values(name, transcript)
    checks_numbers = name in {"hearing_date", "date_of_birth", "expiry_date", "a_number", "receipt_number", "hearing_time"}
    if checks_numbers and value not in second:
        reason = reason or "second_reader_disagrees"
    reason = reason or P.format_problem(name, value)
    span = SourceSpan(text=quote[:300]) if quote else None
    return ExtractedField(name=name, value=value, confidence=conf if not reason else min(conf, 0.5),
                          needs_check=reason is not None, reason=reason, source_span=span)


def read_image(data: bytes, kind: str, client: AIClient = ai) -> ReadResult:
    schema: type[BaseModel] = SCHEMA_FOR_KIND.get(kind, AINotice)
    keys = list(schema.model_fields)
    transcript = client.chat("read_transcribe.v1", _image_message(prompt("read_transcribe.v1"), data),
                             model="vision", timeout=30)
    raw = client.chat("read_extract.v1", _image_message(prompt("read_extract.v1").replace("{keys}", ", ".join(keys)), data),
                      model="vision", timeout=30, json_mode=False)
    try:
        parsed = schema.model_validate(_parse_json(raw))
    except (ValueError, ValidationError):
        repair = client.chat("read_extract.v1.repair", [{"role": "user", "content":
                             "Return only valid JSON with keys " + ", ".join(keys) + " from this text:\n" + raw[:4000]}],
                             model="text", timeout=20)
        try:
            parsed = schema.model_validate(_parse_json(repair))
        except (ValueError, ValidationError):
            return ReadResult(fields=[ExtractedField(name=k, value=None, confidence=0, needs_check=True, reason="unreadable")
                                      for k in keys if k != "notice_type"],
                              mode="ai", message="read_failed", text=transcript)
    fields = []
    for k in keys:
        if k == "notice_type":
            continue
        f = getattr(parsed, k)
        fields.append(cross_check(k, f.value, f.confidence, f.quote, transcript))
    nk = P.notice_kind(transcript) if schema is AINotice else None
    return ReadResult(fields=fields, mode="ai", notice_kind=nk, text=transcript)


NOTICE_KINDS = {"court_notice", "uscis_notice"}
IDENTITY_KEYS = ["full_name", "date_of_birth", "document_number", "expiry_date", "category"]
DIPLOMA_KEYS = ["full_name", "degree", "field_of_study", "institution"]


def read_document(data: bytes, mime: str, kind: str, client: AIClient = ai) -> ReadResult:
    text = ""
    if mime in TEXT_MIMES:
        text = data.decode("utf-8", errors="replace")
    elif mime == PDF_MIME:
        text = pdf_text(data)
        if len(text.strip()) < 40:
            return ReadResult(fields=[], mode="manual", message="scanned_pdf")
    if text:
        if kind in NOTICE_KINDS:
            return read_notice_text(text)
        keys = DIPLOMA_KEYS if kind in {"diploma", "transcript"} else IDENTITY_KEYS
        return read_labelled_text(text, keys)
    try:
        return read_image(data, kind, client)
    except ProviderUnavailable:
        return ReadResult(fields=[], mode="manual", message="ai_unavailable")
