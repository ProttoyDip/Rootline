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
    assert "বিচারক" in smtp.sent[0].get_content()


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
    assert "SECRET123" in smtp.sent[0].get_content()
    assert "SECRET123" not in row.body
