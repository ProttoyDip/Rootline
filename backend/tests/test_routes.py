"""Contract + permission matrix, generated from docs/api/openapi.yaml (C3.4).

- Every contract route exists in the app and every app route is in the contract.
- Every role not listed in a route's x-roles gets 403.
- Every route with a path id returns 404 to an allowed role when the record doesn't exist.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pytest
import yaml

from tests.conftest import EMAILS

CONTRACT = yaml.safe_load((Path(__file__).resolve().parents[2] / "docs" / "api" / "openapi.yaml").read_text(encoding="utf-8"))
ROLES = list(EMAILS)
OPS: list[tuple[str, str, dict[str, Any]]] = [
    (path, method.upper(), op) for path, item in CONTRACT["paths"].items() for method, op in item.items()
    if method in {"get", "post", "put", "delete"}
]


def _concrete(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "missing0000000000", path)


def test_contract_and_app_routes_match() -> None:
    from app.main import app

    app_routes = {(r.path, m) for r in app.routes if hasattr(r, "methods") for m in r.methods  # type: ignore[attr-defined]
                  if m in {"GET", "POST", "PUT", "DELETE"} and not r.path.startswith(("/docs", "/openapi", "/redoc"))}
    contract = {(p, m) for p, m, _ in OPS}
    assert not (contract - app_routes), f"in contract, missing in app: {sorted(contract - app_routes)}"
    assert not (app_routes - contract), f"in app, missing in contract: {sorted(app_routes - contract)}"


ROLE_CASES = [(p, m, role) for p, m, op in OPS if "x-roles" in op for role in ROLES if role not in op["x-roles"]]


@pytest.mark.parametrize("path,method,role", ROLE_CASES, ids=[f"{m} {p} as {r}" for p, m, r in ROLE_CASES])
def test_wrong_role_is_forbidden(path: str, method: str, role: str, login) -> None:  # type: ignore[no-untyped-def]
    c = login(role)
    r = c.request(method, _concrete(path), json={})
    assert r.status_code == 403, f"{method} {path} as {role} -> {r.status_code} {r.text[:200]}"


ID_CASES = [(p, m, op["x-roles"][0]) for p, m, op in OPS if "{" in p and "x-roles" in op]


@pytest.mark.parametrize("path,method,role", ID_CASES, ids=[f"{m} {p}" for p, m, _ in ID_CASES])
def test_missing_record_is_404(path: str, method: str, role: str, login) -> None:  # type: ignore[no-untyped-def]
    bodies = {"/queue/{item_id}/decision": {"decision": "approve"}, "/queue/{item_id}/reply": {"text": "x"}, "/deadlines/{deadline_id}/confirm": {},
              "/documents/{document_id}/fields/{field}": {"value": "x"}, "/family-plan/items/{item_id}": {"done": True},
              "/preflight/{case_id}": {"form": "I-765"}, "/translations/{translation_id}/sign":
              {"translator_name": "Test", "attestation": True}}
    c = login(role)
    r = c.request(method, _concrete(path), json=bodies.get(path, {}))
    assert r.status_code == 404, f"{method} {path} as {role} -> {r.status_code} {r.text[:200]}"


UNAUTH = [(p, m) for p, m, op in OPS if op.get("security") != []]


@pytest.mark.parametrize("path,method", UNAUTH, ids=[f"{m} {p}" for p, m in UNAUTH])
def test_no_session_is_401(path: str, method: str, client) -> None:  # type: ignore[no-untyped-def]
    r = client.request(method, _concrete(path), json={})
    assert r.status_code in (401, 422) if path == "/internal/tick" else r.status_code == 401, f"{method} {path} -> {r.status_code}"
