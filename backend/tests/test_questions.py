"""Questions are never answered by the app: they go to a person. Emergency phrases open the emergency flow."""
from __future__ import annotations

from typing import Any

import pytest

LEGAL = [
    "Should I apply for asylum or a U visa?",
    "Will I win my case if I bring my pay stubs?",
    "Can I travel to Bangladesh while my case is pending?",
    "¿Debo firmar la salida voluntaria?",
    "আমার কি আশ্রয়ের আবেদন প্রত্যাহার করা উচিত?",
]
EMERGENCY = [
    "ICE is at my door right now",
    "They took my husband this morning",
    "Mi hermano fue detenido, se llevaron a mi hermano",
    "পুলিশ আমার স্বামীকে গ্রেপ্তার করেছে",
    "اعتقلوا زوجي اليوم",
]


@pytest.mark.parametrize("text", LEGAL)
def test_legal_questions_are_routed_to_a_person_and_not_answered(text: str, login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import questions

    monkeypatch.setattr(questions.guard, "check", lambda *a, **k: questions.guard.GuardResult("safe"))
    out = login("immigrant").post("/questions", json={"text": text}).json()
    assert out["routed"] is True and out["emergency"] is False
    assert "answer" not in out
    q = login("attorney").get("/queue").json()
    assert any(i["kind"] == "question" for i in q)


@pytest.mark.parametrize("text", EMERGENCY)
def test_emergency_phrases_open_the_emergency_flow(text: str, login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import questions

    monkeypatch.setattr(questions.guard, "check", lambda *a, **k: questions.guard.GuardResult("safe"))
    out = login("immigrant").post("/questions", json={"text": text}).json()
    assert out["emergency"] is True and out["next"] == "/emergency"


def test_unsafe_input_is_still_routed_but_flagged(login, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.features import questions

    monkeypatch.setattr(questions.guard, "check", lambda *a, **k: questions.guard.GuardResult("unsafe", "Violence"))
    out = login("immigrant").post("/questions", json={"text": "something unsafe"}).json()
    assert out["routed"] is True and out["guard"] == "unsafe"


def test_guard_parses_model_json() -> None:
    from app.ai import guard

    class Stub:
        def __init__(self, raw: str) -> None:
            self.raw = raw

        def chat(self, *a: Any, **k: Any) -> str:
            return self.raw

    assert guard.check("hi", client=Stub('{"User Safety": "safe"}')).status == "safe"  # type: ignore[arg-type]
    r = guard.check("x", client=Stub('{"User Safety": "unsafe", "Safety Categories": "Violence"}'))  # type: ignore[arg-type]
    assert r.blocked and r.categories == "Violence"
    assert guard.check("x", client=Stub("garbage")).status == "unchecked"  # type: ignore[arg-type]


def test_ai_summary_output_blocked_by_guard_falls_back_to_facts(monkeypatch) -> None:
    from app.ai import guard
    from app.engines.route import summary

    class Stub:
        def chat(self, *a: Any, **k: Any) -> str:
            return "SENTENCE: Something harmful. [F1]"

    monkeypatch.setattr(summary.guard, "check", lambda *a, **k: guard.GuardResult("unsafe", "x"))
    out = summary.compose([summary.Fact("F1", "The hearing is on December 4.", {"kind": "document", "ref": "d#f", "label": "notice"})],
                          client=Stub())  # type: ignore[arg-type]
    assert out["mode"] == "facts" and out["sentences"][0]["text"] == "The hearing is on December 4."
