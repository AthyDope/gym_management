import os
from contextlib import contextmanager
from dataclasses import dataclass
from threading import Lock
from typing import Iterator
from urllib.parse import urlparse, urlunparse

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker


@dataclass(frozen=True)
class TenantDatabase:
    db_name: str
    database_url: str
    engine: Engine
    session_factory: sessionmaker


class TenantDatabaseManager:
    """Caches SQLAlchemy engines/session factories per tenant database."""

    def __init__(self, platform_database_url: str):
        self.platform_database_url = platform_database_url
        self.pool_size = int(os.getenv("TENANT_DB_POOL_SIZE", "5"))
        self.max_overflow = int(os.getenv("TENANT_DB_MAX_OVERFLOW", "10"))
        self._tenants: dict[str, TenantDatabase] = {}
        self._lock = Lock()

    def tenant_url(self, db_name: str) -> str:
        parsed = urlparse(self.platform_database_url)
        if parsed.scheme.startswith("sqlite"):
            return f"sqlite:///./{db_name}.db"
        return urlunparse(parsed._replace(path=f"/{db_name}"))

    def get_tenant_database(self, db_name: str) -> TenantDatabase:
        if not db_name:
            raise ValueError("Tenant database name is required")
        with self._lock:
            if db_name not in self._tenants:
                database_url = self.tenant_url(db_name)
                connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
                engine_kwargs = {"connect_args": connect_args, "pool_pre_ping": True}
                if not database_url.startswith("sqlite"):
                    engine_kwargs.update({"pool_size": self.pool_size, "max_overflow": self.max_overflow})
                engine = create_engine(database_url, **engine_kwargs)
                self._tenants[db_name] = TenantDatabase(
                    db_name=db_name,
                    database_url=database_url,
                    engine=engine,
                    session_factory=sessionmaker(autocommit=False, autoflush=False, bind=engine),
                )
            return self._tenants[db_name]

    def get_session(self, db_name: str) -> Session:
        return self.get_tenant_database(db_name).session_factory()

    @contextmanager
    def session_scope(self, db_name: str) -> Iterator[Session]:
        session = self.get_session(db_name)
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    def dispose_tenant(self, db_name: str) -> None:
        with self._lock:
            tenant = self._tenants.pop(db_name, None)
            if tenant:
                tenant.engine.dispose()


tenant_db_manager = None


def get_tenant_db_manager() -> TenantDatabaseManager:
    global tenant_db_manager
    if tenant_db_manager is None:
        from app.platform.database import PLATFORM_DATABASE_URL

        tenant_db_manager = TenantDatabaseManager(PLATFORM_DATABASE_URL)
    return tenant_db_manager
