from __future__ import annotations

import os

os.environ["AI_MODE"] = "fixtures"
# TEST_DATABASE_URL runs the same suite on SQL Server (use a throwaway database: tables are dropped)
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or "sqlite://"
os.environ.setdefault("FIELD_ENCRYPTION_KEY", "")
os.environ["TICK_SECRET"] = "test-tick"
os.environ["SMTP_USER"] = os.environ["SMTP_PASSWORD"] = ""  # tests never use the owner's mail account

from collections.abc import Iterator  # noqa: E402
from datetime import UTC, datetime  # noqa: E402

import pytest  # noqa: E402

from app.clock import clock  # noqa: E402

SEED_NOW = datetime(2026, 11, 26, 14, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _frozen_clock() -> Iterator[None]:
    clock.freeze(SEED_NOW)
    yield
    clock.unfreeze()


DEMO_PASSWORD = "demo-pass-123"
EMAILS = {
    "immigrant": "amina@demo.rootline.test",
    "trusted_contact": "farida@demo.rootline.test",
    "caseworker": "lena@demo.rootline.test",
    "accredited_rep": "carlos@demo.rootline.test",
    "attorney": "grace@demo.rootline.test",
    "recruiter": "jordan@demo.rootline.test",
    "admin": "admin@demo.rootline.test",
}


@pytest.fixture()
def app_db():  # type: ignore[no-untyped-def]
    from app.db import Base, SessionLocal, engine
    from app.engines.rule import engine as rules
    from app.features import vault
    from app.main import _hits
    from app.seed import seed

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    rules.clear_overrides()
    _hits.clear()
    vault._failed_logins.clear()
    vault._export_offered.clear()
    with SessionLocal() as db:
        seed(db, DEMO_PASSWORD)
    yield SessionLocal
    rules.clear_overrides()


@pytest.fixture()
def client(app_db):  # type: ignore[no-untyped-def]
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture()
def login(client):  # type: ignore[no-untyped-def]
    from fastapi.testclient import TestClient

    from app.main import app

    def _login(role: str) -> TestClient:
        c = TestClient(app)
        r = c.post("/auth/login", json={"email": EMAILS[role], "password": DEMO_PASSWORD})
        assert r.status_code == 200, r.text
        return c

    return _login
