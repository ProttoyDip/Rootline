"""Rootline API. Routes are thin; features compose the four engines."""
from __future__ import annotations

import logging
import os
import threading
import time
from collections import defaultdict, deque
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal, init_db
from app.features import chat, documents, protect, questions, queue, thrive, vault

log = logging.getLogger("rootline")

RATE_LIMITS = {  # path prefix -> (requests, seconds)
    "/documents": (30, 60),
    "/scam-check": (20, 60),
    "/translations": (10, 60),
    "/transcribe": (10, 60),
    "/policy-radar/scan": (5, 300),
    "/coach/session": (20, 60),
    "/questions": (10, 60),
    "/chat": (20, 60),
    "/auth/login": (20, 60),
    "/auth/register": (5, 300),
    "/auth/forgot": (5, 300),
    "/auth/reset": (10, 300),
}
_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def _load_overrides() -> None:
    from app.engines.rule import engine
    from app.models import RuleOverride

    with SessionLocal() as db:
        for o in db.scalars(select(RuleOverride).order_by(RuleOverride.approved_at)):
            engine.set_override(o.rule_file, o.rule_key, o.row)


def _scheduler_loop() -> None:
    from app.engines.remind import notifier

    while True:
        try:
            with SessionLocal() as db:
                notifier.tick(db)
        except Exception:  # noqa: BLE001
            log.exception("scheduler tick failed")
        time.sleep(60)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    _load_overrides()
    if os.environ.get("ROOTLINE_SCHEDULER", "1") == "1" and settings.database_url != "sqlite://":
        threading.Thread(target=_scheduler_loop, daemon=True, name="rootline-scheduler").start()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Rootline API", version="0.1.0", lifespan=lifespan,
                  docs_url=None if settings.env == "production" else "/docs")
    app.add_middleware(CORSMiddleware, allow_origins=[settings.web_origin], allow_credentials=True,
                       allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type"])

    @app.middleware("http")
    async def guard(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        path = request.url.path
        for prefix, (limit, window) in RATE_LIMITS.items():
            if path.startswith(prefix) and request.method != "GET":
                key = (request.client.host if request.client else "?", prefix)
                now = time.monotonic()
                q = _hits[key]
                while q and now - q[0] > window:
                    q.popleft()
                if len(q) >= limit:
                    return JSONResponse({"code": "rate_limited", "message": "Too many requests. Wait a minute and try again."},
                                        status_code=429)
                q.append(now)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "no-store"
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        return response

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
        body: dict[str, Any] = exc.detail if isinstance(exc.detail, dict) else {"code": "error", "message": str(exc.detail)}
        return JSONResponse(body, status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        fields = [".".join(str(p) for p in e["loc"][1:]) for e in exc.errors()]
        return JSONResponse({"code": "invalid", "message": "Some fields need fixing.", "fields": fields}, status_code=422)

    for r in (vault.router, documents.router, protect.router, queue.router, questions.router, chat.router, thrive.router):
        app.include_router(r)
    return app


app = create_app()
