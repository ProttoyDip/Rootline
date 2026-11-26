"""Rootline eval: per-field accuracy with 95% Wilson intervals, per document type, compared with the last run.

Modes:
  --mode text    READ's regex path on the .txt files (deterministic, no API calls; runs in CI)
  --mode image   READ's live vision path on the .png files (needs NVIDIA keys in .env)

A field is "correct" when the value matches the truth. It is "safe" when it is correct OR flagged needs_check
(a person confirms it before anything is scheduled). "Silent errors" are wrong values NOT flagged: the dangerous kind.

Run: backend/.venv/Scripts/python eval/run_eval.py --mode text
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "backend"))


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (round(max(0.0, c - h), 4), round(min(1.0, c + h), 4))


def rate(k: int, n: int) -> dict[str, Any]:
    lo, hi = wilson(k, n)
    return {"k": k, "n": n, "rate": round(k / n, 4) if n else None, "ci95": [lo, hi]}


def load(name: str) -> list[dict[str, Any]]:
    return [json.loads(x) for x in (ROOT / "datasets" / f"{name}.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()]


def norm(v: Any) -> str | None:
    return None if v is None else str(v).strip().casefold()


def read_docs(mode: str) -> dict[str, Any]:
    from app.engines.read.reader import read_document

    groups = {"notices": load("notices"), "identity": load("identity"), "diplomas": load("diplomas")}
    out: dict[str, Any] = {}

    from app.ai.client import ai

    if mode == "image":
        # Measure reading, not the outage policy (tested in test_keypool.py): NVIDIA only, fresh pool per document.
        ai.providers = [p for p in ai.providers if p.name == "nvidia"]

    def one(row: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
        for prov in ai.providers:
            prov.pool._down_until = None
            prov.pool._cool_until.clear()
        path = ROOT / "datasets" / "files" / f"{row['id']}.{'txt' if mode == 'text' else 'png'}"
        mime = "text/plain" if mode == "text" else "image/png"
        res = read_document(path.read_bytes(), mime, row["kind"])
        return row, {f.name: f for f in res.fields} | {"__mode": res.mode}  # type: ignore[dict-item]

    for gname, rows in groups.items():
        with ThreadPoolExecutor(max_workers=1) as pool:
            results = list(pool.map(one, rows))
        per_field: dict[str, dict[str, int]] = {}
        failures = []
        for row, fields in results:
            for fname, truth in row["truth"].items():
                f = fields.get(fname)
                value = getattr(f, "value", None)
                flagged = bool(getattr(f, "needs_check", True))
                s = per_field.setdefault(fname, {"n": 0, "correct": 0, "safe": 0, "silent": 0, "flagged": 0})
                s["n"] += 1
                if truth is None:
                    correct = value is None or flagged
                else:
                    correct = norm(value) == norm(truth) and not flagged
                ok_value = truth is not None and norm(value) == norm(truth)
                s["correct"] += int(correct)
                s["flagged"] += int(flagged)
                safe = correct or flagged or ok_value
                s["safe"] += int(safe)
                if not safe:
                    s["silent"] += 1
                    failures.append({"id": row["id"], "variant": row["variant"], "field": fname, "truth": truth, "got": value})
        out[gname] = {
            "documents": len(rows),
            "fields": {k: {"accuracy": rate(v["correct"], v["n"]), "safe": rate(v["safe"], v["n"]),
                           "flagged_for_check": v["flagged"], "silent_errors": v["silent"]} for k, v in per_field.items()},
            "silent_error_examples": failures[:10],
        }
    return out


def scam() -> dict[str, Any]:
    from app.engines.rule.compute import red_flags

    rows = load("scam")
    right = 0
    misses = []
    for r in rows:
        flagged = bool(red_flags(r["text"]))
        ok = flagged == (r["label"] == "scam")
        right += ok
        if not ok:
            misses.append(r["id"])
    return {"classified_correctly": rate(right, len(rows)), "misses": misses,
            "note": "Rules only (no search). 'Real' messages must not be called a likely scam; a scam must be."}


def translations() -> dict[str, Any]:
    from app.features.protect import translation_flags

    rows = load("translations")
    caught = 0
    for r in rows:
        kinds = {f["kind"] for f in translation_flags(r["source"], r["back"], "en")}
        caught += r["planted"] in kinds
    return {"planted_errors_caught": rate(caught, len(rows))}


def voice() -> dict[str, Any]:
    from app.engines.rule import engine
    from app.engines.rule.compute import civics_check

    bank = {q["id"]: q["a"] for q in engine.require("civics", "practice_questions").value}
    rows = load("voice")
    right = sum(civics_check(r["answer"], bank[r["question_id"]]) == r["correct"] for r in rows)
    return {"answers_scored_correctly": rate(right, len(rows)),
            "note": "Typed answers. Speech-to-text is not available on this NVIDIA key (docs/MODELS.md)."}


def compare(current: dict[str, Any], mode: str) -> dict[str, Any]:
    prev_files = sorted((ROOT / "results").glob(f"*-{mode}.json"))
    if not prev_files:
        return {"previous": None}
    prev = json.loads(prev_files[-1].read_text(encoding="utf-8"))
    diffs = {}
    for g, data in current["documents"].items():
        for f, m in data["fields"].items():
            before = prev.get("documents", {}).get(g, {}).get("fields", {}).get(f, {}).get("accuracy", {}).get("rate")
            if before is not None and m["accuracy"]["rate"] is not None:
                diffs[f"{g}.{f}"] = round(m["accuracy"]["rate"] - before, 4)
    return {"previous": prev_files[-1].name, "accuracy_change": diffs,
            "regressions": [k for k, v in diffs.items() if v < 0]}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["text", "image"], default="text")
    args = ap.parse_args()
    if args.mode == "text":
        os.environ["AI_MODE"] = "fixtures"
    else:
        os.environ.pop("AI_MODE", None)
    result: dict[str, Any] = {
        "run_at": datetime.now(UTC).isoformat(timespec="seconds"), "mode": args.mode,
        "documents": read_docs(args.mode), "scam": scam(), "translations": translations(), "voice": voice(),
    }
    from app.ai.client import MODELS

    result["models"] = MODELS if args.mode == "image" else "none (regex path)"
    result["comparison"] = compare(result, args.mode)
    (ROOT / "results").mkdir(exist_ok=True)
    out = ROOT / "results" / f"{datetime.now(UTC).date().isoformat()}-{args.mode}.json"
    out.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    silent = sum(f["silent_errors"] for g in result["documents"].values() for f in g["fields"].values())
    print(f"wrote {out.relative_to(ROOT.parent)}  silent errors: {silent}")
    for g, data in result["documents"].items():
        for f, m in data["fields"].items():
            a, s = m["accuracy"], m["safe"]
            print(f"  {g:9} {f:16} accuracy {a['rate']:.3f} {a['ci95']}  safe {s['rate']:.3f}  silent {m['silent_errors']}")
    print(f"  scam rules {result['scam']['classified_correctly']['rate']}  translations {result['translations']['planted_errors_caught']['rate']}"
          f"  civics answers {result['voice']['answers_scored_correctly']['rate']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
