"""Email sending: a message is only "sent" when a mail server accepted it. No real network here."""
from __future__ import annotations

import smtplib

import pytest
from sqlalchemy import select

from app.config import settings
from app.engines.remind import notifier
from app.models import OutboxMessage


class FakeSMTP:
    sent: list = []
    fail = False

    def __init__(self, host, port, timeout):  # type: ignore[no-untyped-def]
        self.where = (host, port)

    def __enter__(self):  # type: ignore[no-untyped-def]
        return self

    def __exit__(self, *args):  # type: ignore[no-untyped-def]
        return False

    def starttls(self, context):  # type: ignore[no-untyped-def]
        assert context.verify_mode  # the certificate is checked

    def login(self, user, password):  # type: ignore[no-untyped-def]
        if self.fail:
            raise smtplib.SMTPAuthenticationError(535, b"bad")

    def send_message(self, message):  # type: ignore[no-untyped-def]
        self.sent.append(message)


@pytest.fixture()
def smtp(monkeypatch):  # type: ignore[no-untyped-def]
    FakeSMTP.sent, FakeSMTP.fail = [], False
    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(settings, "smtp_user", "rootline@mailhost.org")
    monkeypatch.setattr(settings, "smtp_password", "app-password")
    return FakeSMTP


def _send(app_db, recipient, channel="email", kind="reminder", body="বিচারক: court on Friday"):  # type: ignore[no-untyped-def]
    with app_db() as db:
        msg = notifier.send(db, channel=channel, recipient=recipient, body=body, kind=kind, ref="r", household_id=None)
        db.commit()
        return db.scalar(select(OutboxMessage).where(OutboxMessage.id == msg.id))


def test_without_mail_settings_nothing_is_sent_and_it_says_so(app_db) -> None:  # type: ignore[no-untyped-def]
    assert settings.smtp_user == ""  # tests never use the owner's mail account
    assert _send(app_db, "someone@mailhost.org").status == "simulated"


def test_a_real_address_is_emailed(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    row = _send(app_db, "someone@mailhost.org")
    assert row.status == "sent"
    assert smtp.sent[0]["To"] == "someone@mailhost.org"
    assert "বিচারক" in _part(smtp.sent[0], "plain") and "বিচারক" in _part(smtp.sent[0], "html")


@pytest.mark.parametrize("recipient,channel", [("amina@demo.rootline.test", "email"), ("x@example.com", "email"),
                                               ("+1-555-0101", "sms_sim")])
def test_demo_addresses_and_texts_are_never_sent(app_db, smtp, recipient, channel) -> None:  # type: ignore[no-untyped-def]
    assert _send(app_db, recipient, channel=channel).status == "simulated"
    assert smtp.sent == []


def test_a_mail_server_failure_is_recorded_not_raised(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    smtp.fail = True
    row = _send(app_db, "someone@mailhost.org")
    assert row.status == "failed" and row.sent_at is None


def test_a_delivered_reset_link_is_not_kept_in_the_database(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    row = _send(app_db, "someone@mailhost.org", kind="password_reset", body="reset: http://x/reset?token=SECRET123")
    assert "SECRET123" in _part(smtp.sent[0], "plain") and "SECRET123" in _part(smtp.sent[0], "html")
    assert "SECRET123" not in row.body


def _part(message, kind):  # type: ignore[no-untyped-def]
    return message.get_body(preferencelist=(kind,)).get_content()


def test_the_email_carries_the_site_design_with_a_button_and_escaped_text(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    _send(app_db, "someone@mailhost.org", kind="password_reset", body="Reset:\nhttp://x/en/reset?token=abc&b=1\n<script>x</script>")
    html = _part(smtp.sent[0], "html")
    assert "#1d4e6b" in html and "Rootline" in html  # the harbour blue and the name
    assert 'href="http://x/en/reset?token=abc&amp;b=1"' in html
    assert "<script>" not in html and "&lt;script&gt;" in html


def test_arabic_mail_reads_right_to_left(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    with app_db() as db:
        notifier.send(db, channel="email", recipient="someone@mailhost.org", body="مرحبا", kind="reminder", ref="r",
                      household_id=None, locale="ar")
    assert 'dir="rtl"' in _part(smtp.sent[0], "html")


def test_a_discreet_message_is_plain_text_with_no_branding(app_db, smtp) -> None:  # type: ignore[no-untyped-def]
    with app_db() as db:
        notifier.send(db, channel="email", recipient="someone@mailhost.org", body="Call when free.", kind="reminder",
                      ref="r", household_id=None, discreet=True)
    assert not smtp.sent[0].is_multipart() and "Rootline" not in smtp.sent[0].as_string().split("Call")[1]
    assert smtp.sent[0]["Subject"] == "A message for you"


def test_the_reset_mail_is_in_the_persons_language(client, app_db) -> None:  # type: ignore[no-untyped-def]
    client.post("/auth/forgot", json={"email": "amina@demo.rootline.test"})  # Amina reads Bangla
    with app_db() as db:
        row = db.scalar(select(OutboxMessage).where(OutboxMessage.kind == "password_reset"))
    assert "পাসওয়ার্ড" in row.body and "/bn/reset?token=" in row.body


def test_a_reminder_shows_the_court_time_not_utc() -> None:
    from datetime import UTC, datetime

    from app.models import Deadline

    nine_in_new_york = Deadline(title="Court hearing", kind="hearing", due_at=datetime(2026, 12, 5, 14, 0, tzinfo=UTC),
                                timezone="America/New_York")
    body = notifier.reminder_body(nine_in_new_york, "7d", "en")
    assert "2026-12-05 09:00" in body and "14:00" not in body
