"""Tavily search with the key-pool pattern and an include_domains allowlist per use case.
Every result keeps its URL and the time it was fetched. Results off the allowlist are dropped."""
from __future__ import annotations

import json
from typing import Any
from urllib.parse import urlparse

import httpx

from app.ai.client import input_hash
from app.ai.keypool import RETRYABLE, KeyPool, ProviderUnavailable
from app.clock import clock
from app.config import BACKEND_DIR, Settings, settings

FIXTURES = BACKEND_DIR / "fixtures" / "search"

DOMAINS: dict[str, list[str]] = {
    "scam": ["justice.gov", "uscis.gov", "nycourts.gov", "calbar.ca.gov", "floridabar.org", "texasbar.com"],
    "policy": ["uscis.gov", "justice.gov", "ice.gov", "federalregister.gov"],
    "pay": ["dol.ny.gov", "dol.gov"],
    "credential": ["op.nysed.gov", "ncees.org"],
    "help": ["uscis.gov", "justice.gov", "ice.gov", "dol.gov", "usa.gov"],
}


def on_allowlist(url: str, domains: list[str]) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host == d or host.endswith("." + d) for d in domains)


class SearchClient:
    def __init__(self, cfg: Settings = settings, transport: httpx.BaseTransport | None = None) -> None:
        self.cfg = cfg
        self.pool = KeyPool("tavily", cfg.tavily_api_keys)
        self._transport = transport

    @property
    def mode(self) -> str:
        if self.cfg.ai_mode == "fixtures":
            return "fixtures"
        return "live" if self.cfg.tavily_api_keys else "unavailable"

    def search(self, use: str, query: str, max_results: int = 5) -> list[dict[str, Any]]:
        domains = DOMAINS[use]
        payload = {"use": use, "query": query}
        if self.mode == "fixtures":
            path = FIXTURES / f"{use}.{input_hash(payload)}.json"
            if not path.exists():
                raise ProviderUnavailable("tavily-fixtures")
            results = json.loads(path.read_text(encoding="utf-8"))["results"]
            return [r for r in results if on_allowlist(r["url"], domains)]
        if self.mode == "unavailable":
            raise ProviderUnavailable("tavily")
        for _ in range(len(self.pool.keys)):
            idx, key = self.pool.take()
            try:
                with httpx.Client(timeout=15, transport=self._transport) as c:
                    r = c.post("https://api.tavily.com/search", json={
                        "query": query, "include_domains": domains, "max_results": max_results,
                        "search_depth": "basic",
                    }, headers={"Authorization": f"Bearer {key}"})
            except httpx.HTTPError as exc:
                self.pool.mark_failed(idx, type(exc).__name__)
                continue
            if r.status_code == 200:
                fetched = clock.now().isoformat()
                return [
                    {"title": it.get("title", ""), "url": it["url"], "content": (it.get("content") or "")[:600],
                     "fetched_at": fetched}
                    for it in r.json().get("results", []) if on_allowlist(it.get("url", ""), domains)
                ]
            if r.status_code in RETRYABLE:
                self.pool.mark_failed(idx, f"HTTP {r.status_code}")
                continue
            raise ProviderUnavailable("tavily", 60)
        self.pool.mark_down()
        raise ProviderUnavailable("tavily")


search = SearchClient()
