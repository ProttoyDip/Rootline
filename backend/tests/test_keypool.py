"""The key pool: a 429 moves to the next key; all keys failing gives ProviderUnavailable for 5 minutes."""
from __future__ import annotations

from datetime import timedelta

import httpx
import pytest

from app.ai.client import AIClient
from app.ai.keypool import KeyPool, ProviderUnavailable
from app.clock import clock
from app.config import Settings


def _cfg(n: int = 3) -> Settings:
    return Settings(ai_mode="live", nvidia_api_keys=[f"nvapi-test-{i}" for i in range(n)])


def _ok(content: str = "hello") -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})


def test_429_moves_to_next_key() -> None:
    seen: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append(req.headers["Authorization"])
        return httpx.Response(429) if len(seen) == 1 else _ok()

    client = AIClient(_cfg(), transport=httpx.MockTransport(handler))
    assert client.chat("t", [{"role": "user", "content": "hi"}]) == "hello"
    assert seen == ["Bearer nvapi-test-0", "Bearer nvapi-test-1"]


def test_5xx_cools_key_for_60s_then_it_returns() -> None:
    pool = KeyPool("x", ["a", "b"])
    i, _ = pool.take()
    pool.mark_failed(i, "HTTP 503")
    assert i not in pool.available()
    clock.freeze(clock.now() + timedelta(seconds=61))
    assert i in pool.available()


def test_all_keys_fail_raises_provider_unavailable_for_5_minutes() -> None:
    calls = {"n": 0}

    def handler(req: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(503)

    client = AIClient(_cfg(2), transport=httpx.MockTransport(handler))
    with pytest.raises(ProviderUnavailable):
        client.chat("t", [])
    assert calls["n"] == 2
    # Still down two minutes later, without calling the provider again.
    clock.freeze(clock.now() + timedelta(minutes=2))
    with pytest.raises(ProviderUnavailable):
        client.chat("t", [])
    assert calls["n"] == 2


def test_round_robin_spreads_calls() -> None:
    seen: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append(req.headers["Authorization"][-1])
        return _ok()

    client = AIClient(_cfg(3), transport=httpx.MockTransport(handler))
    for _ in range(4):
        client.chat("t", [])
    assert seen == ["0", "1", "2", "0"]


def test_keys_never_appear_in_logs_or_repr(caplog: pytest.LogCaptureFixture) -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        return httpx.Response(429)

    client = AIClient(_cfg(2), transport=httpx.MockTransport(handler))
    with pytest.raises(ProviderUnavailable):
        client.chat("t", [])
    assert "nvapi-test" not in caplog.text
    assert "key#1" in caplog.text
    assert "nvapi" not in repr(client.pool)


def test_no_keys_means_unavailable_not_a_guess() -> None:
    client = AIClient(Settings(ai_mode="live", nvidia_api_keys=[]))
    with pytest.raises(ProviderUnavailable):
        client.chat("t", [])


def test_fixture_mode_missing_fixture_is_unavailable() -> None:
    client = AIClient(Settings(ai_mode="fixtures"))
    with pytest.raises(ProviderUnavailable):
        client.chat("never-recorded", [{"role": "user", "content": "x"}])


def test_falls_back_to_openrouter_when_every_nvidia_key_fails() -> None:
    hosts: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        hosts.append(req.url.host)
        return httpx.Response(503) if req.url.host == "integrate.api.nvidia.com" else _ok("from fallback")

    cfg = Settings(ai_mode="live", nvidia_api_keys=["nvapi-test-0"], openrouter_api_keys=["sk-or-test"])
    client = AIClient(cfg, transport=httpx.MockTransport(handler))
    assert client.chat("t", []) == "from fallback"
    assert hosts == ["integrate.api.nvidia.com", "openrouter.ai"]
    assert client.last_provider == "openrouter"
