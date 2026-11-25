from __future__ import annotations

import os

os.environ["AI_MODE"] = "fixtures"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ.setdefault("FIELD_ENCRYPTION_KEY", "")
os.environ["TICK_SECRET"] = "test-tick"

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
