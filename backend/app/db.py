"""The Store: SQLAlchemy over SQL Server (Docker, see docker-compose.yml) or SQLite (tests, no-Docker runs)."""
from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        from sqlalchemy.pool import StaticPool

        extra = {"poolclass": StaticPool} if url in ("sqlite://", "sqlite:///:memory:") else {}
        eng = create_engine(url, connect_args={"check_same_thread": False}, **extra)

        @event.listens_for(eng, "connect")
        def _fk(dbapi_conn, _):  # type: ignore[no-untyped-def]
            dbapi_conn.execute("PRAGMA foreign_keys=ON")

        return eng
    return create_engine(url, pool_pre_ping=True)


engine = make_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_database(url: str) -> None:
    """SQL Server starts with no application database: create it on first run."""
    parsed = make_url(url)
    if not parsed.drivername.startswith("mssql") or not parsed.database:
        return
    name = parsed.database
    if not name.replace("_", "").isalnum():
        raise ValueError("Database name may only use letters, digits and underscores.")
    master = create_engine(parsed.set(database="master"), isolation_level="AUTOCOMMIT")
    with master.connect() as conn:
        if conn.exec_driver_sql(f"SELECT DB_ID('{name}')").scalar() is None:
            conn.exec_driver_sql(f"CREATE DATABASE {name}")
            # readers don't block behind a writer, as they behaved before
            conn.exec_driver_sql(f"ALTER DATABASE {name} SET READ_COMMITTED_SNAPSHOT ON")
    master.dispose()


def init_db(eng: Engine | None = None) -> None:
    from app import models  # noqa: F401  (register tables)

    ensure_database((eng or engine).url.render_as_string(hide_password=False))
    Base.metadata.create_all(eng or engine)
