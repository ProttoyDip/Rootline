"""Strict schemas for extracted fields. A field gets a value only if it is visible in the source."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, model_validator

CONFIDENCE_FLOOR = 0.85


class SourceSpan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(max_length=300)
    page: int | None = None


class ExtractedField(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str
    value: str | None
    confidence: float = Field(ge=0, le=1)
    needs_check: bool = True
    reason: str | None = None
    source_span: SourceSpan | None = None
    confirmed_by: str | None = None

    @model_validator(mode="after")
    def _value_without_span_needs_check(self) -> ExtractedField:
        if self.value is not None and self.source_span is None and self.confirmed_by is None:
            self.needs_check = True
        return self


class AIField(BaseModel):
    """What the model must return per field. `quote` is the exact text it read the value from."""

    model_config = ConfigDict(extra="ignore")
    value: str | None = None
    confidence: float = Field(default=0, ge=0, le=1)
    quote: str | None = None


class AINotice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    notice_type: AIField = AIField()
    hearing_date: AIField = AIField()
    hearing_time: AIField = AIField()
    court: AIField = AIField()
    a_number: AIField = AIField()
    receipt_number: AIField = AIField()
    person_name: AIField = AIField()


class AIIdentity(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: AIField = AIField()
    date_of_birth: AIField = AIField()
    document_number: AIField = AIField()
    expiry_date: AIField = AIField()
    category: AIField = AIField()
    a_number: AIField = AIField()


class AIDiploma(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: AIField = AIField()
    degree: AIField = AIField()
    field_of_study: AIField = AIField()
    institution: AIField = AIField()
    country: AIField = AIField()
    year: AIField = AIField()


SCHEMA_FOR_KIND: dict[str, type[BaseModel]] = {
    "court_notice": AINotice,
    "uscis_notice": AINotice,
    "passport": AIIdentity,
    "work_permit": AIIdentity,
    "birth_certificate": AIIdentity,
    "diploma": AIDiploma,
    "transcript": AIDiploma,
}
