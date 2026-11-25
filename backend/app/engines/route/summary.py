"""Attorney summaries, sentence by sentence, each citing the client's own documents.

Facts come only from confirmed extracted fields, deadlines (with their rules) and pre-flight results.
With AI available, the model drafts sentences that must cite fact ids; any sentence without a valid
citation is dropped (C1.4). Without AI, each fact becomes one plain sentence with its citation.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from app.ai import guard
from app.ai.client import AIClient, ai, prompt
from app.ai.keypool import ProviderUnavailable


@dataclass
class Fact:
    id: str
    text: str
    citation: dict[str, Any]


LINE = re.compile(r"^\s*(?:SENTENCE:)?\s*(.+?)\s*\[([F\d,\s]+)\]\s*$")


def parse_cited(raw: str, facts: list[Fact]) -> tuple[list[dict[str, Any]], int]:
    by_id = {f.id: f for f in facts}
    kept: list[dict[str, Any]] = []
    dropped = 0
    for line in raw.splitlines():
        line = line.strip()
        if not line:
            continue
        m = LINE.match(line)
        ids = [i.strip() for i in m.group(2).split(",")] if m else []
        cites: list[dict[str, Any]] = []
        for i in ids:
            c = by_id.get(i)
            if c and c.citation["ref"].split("#")[0] not in {x["ref"].split("#")[0] for x in cites}:
                cites.append(c.citation)  # one chip per source document
        if not m or not cites:
            dropped += 1
            continue
        kept.append({"text": m.group(1).strip(), "citations": cites})
    return kept, dropped


def compose(facts: list[Fact], client: AIClient = ai) -> dict[str, Any]:
    if not facts:
        return {"sentences": [], "dropped": 0, "mode": "none"}
    listing = "\n".join(f"{f.id}: {f.text} (source: {f.citation.get('label')})" for f in facts)
    try:
        raw = client.chat("summary_cite.v1", [{"role": "system", "content": prompt("summary_cite.v1")},
                                              {"role": "user", "content": listing}], model="text", timeout=20)
        sentences, dropped = parse_cited(raw, facts)
        if sentences and guard.check(" ".join(s["text"] for s in sentences), role="assistant", client=client).blocked:
            sentences = []
        if sentences:
            return {"sentences": sentences, "dropped": dropped, "mode": "ai"}
    except ProviderUnavailable:
        pass
    return {"sentences": [{"text": f.text, "citations": [f.citation]} for f in facts], "dropped": 0, "mode": "facts"}
