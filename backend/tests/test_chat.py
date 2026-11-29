"""The help chat: what goes to a person, what may be answered, and who can read it. AI and search are faked."""
from __future__ import annotations

import json

import pytest
from sqlalchemy import select

from app.ai.keypool import ProviderUnavailable
from app.features import chat
from app.models import ChatMessage, ReviewItem


class Fake:
    """Stands in for NVIDIA and Tavily and remembers what each was given."""

    def __init__(self) -> None:
        self.route = "general"
        self.app_answer = "Open Menu, then Scan notice."
        self.answer = "File Form AR-11 within 10 days of moving [1]."
        self.results = [{"title": "Change of address", "url": "https://www.uscis.gov/addresschange", "content": "AR-11"}]
        self.seen: list[tuple[str, str]] = []
        self.searched: list[str] = []
        self.down = False

    def chat(self, prompt_id, messages, **kwargs):  # type: ignore[no-untyped-def]
        if prompt_id.startswith("guard"):
            return '{"User Safety": "safe"}'
        if self.down:
            raise ProviderUnavailable("nvidia")
        self.seen.append((prompt_id, messages[-1]["content"]))
        if prompt_id == "chat_route.v1":
            return json.dumps({"route": self.route})
        return self.app_answer if prompt_id == "app_guide.v1" else self.answer

    def search(self, use, query, max_results=5):  # type: ignore[no-untyped-def]
        self.searched.append(query)
        return self.results


@pytest.fixture()
def fake(monkeypatch):  # type: ignore[no-untyped-def]
    f = Fake()
    monkeypatch.setattr(chat.ai, "chat", f.chat)
    monkeypatch.setattr(chat.search, "search", f.search)
    return f


def say(client, text, **more):  # type: ignore[no-untyped-def]
    r = client.post("/chat", json={"text": text, **more})
    assert r.status_code == 201, r.text
    return r.json()["messages"][-1]  # the reply


def to_reps(app_db):  # type: ignore[no-untyped-def]
    with app_db() as db:
        q = select(ChatMessage).where(ChatMessage.to_rep == True, ChatMessage.sender == "family")  # noqa: E712
        return [m.text for m in db.scalars(q.order_by(ChatMessage.seq))]


@pytest.mark.parametrize("text", [
    "My case was moved, what now?", "My A-number is A000-111-222", "Receipt IOE0912345678 has not changed",
    "¿Qué pasa con mi caso?", "আমার মামলা কী অবস্থায় আছে?"])
def test_sensitive_text_goes_to_a_person_and_never_to_search(login, app_db, fake, text) -> None:  # type: ignore[no-untyped-def]
    reply = say(login("immigrant"), text)
    assert reply["kind"] == "routed"
    assert fake.searched == [] and fake.seen == []  # no outside service saw it
    assert to_reps(app_db) == [text]


def test_an_emergency_phrase_points_to_the_button_and_sends_nothing(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    from app.models import EmergencyEvent

    assert say(login("immigrant"), "ICE is here at the door")["kind"] == "emergency"
    with app_db() as db:
        assert db.scalars(select(EmergencyEvent)).all() == []  # only holding the face sends an alert
    assert fake.searched == []


def test_the_person_can_send_anything_to_their_representative(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    assert say(login("immigrant"), "Can we talk on Friday?", to_rep=True)["kind"] == "routed"
    assert to_reps(app_db) == ["Can we talk on Friday?"] and fake.seen == []


def test_a_general_question_is_answered_with_official_sources(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    reply = say(login("immigrant"), "How do people report a new address?")
    assert reply["kind"] == "answer" and "[1]" in reply["text"]
    assert [s["url"] for s in reply["sources"]] == ["https://www.uscis.gov/addresschange"]
    assert to_reps(app_db) == []


def test_an_app_question_is_answered_from_the_app_guide_without_search(login, fake) -> None:  # type: ignore[no-untyped-def]
    fake.route = "app"
    reply = say(login("immigrant"), "How do I scan a notice?")
    assert reply["kind"] == "answer" and "Scan notice" in reply["text"] and fake.searched == []


def test_anything_else_is_refused(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    fake.route = "off_topic"
    assert say(login("immigrant"), "Write me a poem about football")["kind"] == "refused"
    assert fake.searched == [] and to_reps(app_db) == []


@pytest.mark.parametrize("answer,results", [
    ("You should be fine.", None),                    # no citation
    ("It takes a week [7].", None),                   # cites a source that does not exist
    ("Anything [1].", []),                            # nothing official found
    ("NOT_COVERED", None)])
def test_an_answer_without_a_real_source_goes_to_a_person(login, app_db, fake, answer, results) -> None:  # type: ignore[no-untyped-def]
    fake.answer = answer
    if results is not None:
        fake.results = results
    reply = say(login("immigrant"), "How long does a renewal take?")
    assert reply["kind"] == "unsure" and reply["text"] == ""
    assert to_reps(app_db) == ["How long does a renewal take?"]


def test_with_the_ai_down_the_message_still_reaches_a_person(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    fake.down = True
    assert say(login("immigrant"), "How do I scan a notice?")["kind"] == "unsure"
    assert to_reps(app_db) == ["How do I scan a notice?"]


def test_without_a_representative_it_says_so(client, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    client.post("/auth/register", json={"name": "Demo Newcomer", "email": "new2@demo.rootline.test", "password": "long-enough-pass"})
    assert say(client, "My case is late")["kind"] == "no_rep"


def test_one_open_question_per_case_and_the_reply_comes_back(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    family = login("immigrant")
    say(family, "My case was moved")
    say(family, "My hearing is far away")
    fake.route = "app"
    say(family, "How do I scan a notice?")  # chat with the bot: not for the legal team
    with app_db() as db:
        items = db.scalars(select(ReviewItem).where(ReviewItem.kind == "question", ReviewItem.status == "open")).all()
        assert len(items) == 1
        item_id = items[0].id

    staff = login("attorney")
    thread = staff.get(f"/queue/{item_id}").json()["chat"]
    assert [m["text"] for m in thread if m["sender"] == "family"] == ["My case was moved", "My hearing is far away"]
    assert not any("scan a notice" in m["text"] for m in thread)
    assert staff.post(f"/queue/{item_id}/reply", json={"text": "We will call you Monday."}).status_code == 201

    mine = login("immigrant").get("/chat").json()
    assert mine[-1]["sender"] == "rep" and mine[-1]["text"] == "We will call you Monday."


def test_only_the_right_people_read_and_reply(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    say(login("immigrant"), "My case was moved")
    with app_db() as db:
        item_id = db.scalar(select(ReviewItem.id).where(ReviewItem.kind == "question"))
    for role in ("caseworker", "immigrant", "recruiter", "trusted_contact"):
        assert login(role).post(f"/queue/{item_id}/reply", json={"text": "hi"}).status_code == 403
    for role in ("attorney", "recruiter", "trusted_contact"):
        assert login(role).get("/chat").status_code == 403


def test_chat_is_in_the_export_and_removed_with_the_account(login, app_db, fake) -> None:  # type: ignore[no-untyped-def]
    family = login("immigrant")
    say(family, "My case was moved")
    hid = family.get("/me").json()["household_id"]
    export = family.post("/me/export").json()["export"]
    assert any(m["text"] == "My case was moved" for m in export["chat"])
    assert family.request("DELETE", "/me", json={"confirm": "DELETE", "export_offered": True}).status_code == 204
    with app_db() as db:
        assert db.scalars(select(ChatMessage).where(ChatMessage.household_id == hid)).all() == []


@pytest.mark.parametrize("text", ["Reach me on +1 (555) 010-1234", "Write to someone@mailhost.org about the form", "SSN 123-45-6789"])
def test_contact_details_never_leave_for_outside_services(login, app_db, fake, text) -> None:  # type: ignore[no-untyped-def]
    assert say(login("immigrant"), text)["kind"] == "routed"
    assert fake.searched == [] and fake.seen == []


def test_a_blank_message_is_rejected(login, fake) -> None:  # type: ignore[no-untyped-def]
    assert login("immigrant").post("/chat", json={"text": "    "}).status_code == 422
