import re
from dataclasses import dataclass
from urllib.parse import urlparse, urlunparse

import psycopg2
from sqlalchemy import create_engine, text

from app.database.database import Base
from app.database.database_manager import get_tenant_db_manager


@dataclass
class TenantProvisionResult:
    db_name: str
    database_url: str
    created_database: bool


def slugify_database_name(gym_name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", gym_name.lower()).strip("_")
    slug = re.sub(r"_+", "_", slug) or "gym"
    return f"{slug}_db"


def tenant_url_from_platform_url(platform_url: str, db_name: str) -> str:
    parsed = urlparse(platform_url)
    path = f"/{db_name}"
    return urlunparse(parsed._replace(path=path))


def create_postgres_database_if_missing(admin_database_url: str, db_name: str) -> bool:
    parsed = urlparse(admin_database_url)
    admin_url = urlunparse(parsed._replace(path="/postgres"))
    conn = psycopg2.connect(admin_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
            exists = cursor.fetchone() is not None
            if exists:
                return False
            safe_db_name = re.sub(r"[^a-zA-Z0-9_]", "", db_name)
            cursor.execute(f'CREATE DATABASE "{safe_db_name}"')
            return True
    finally:
        conn.close()


def initialize_tenant_schema(database_url: str) -> None:
    engine = create_engine(database_url)
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(text("SELECT 1"))
    engine.dispose()


def initialize_tenant_schema_by_name(db_name: str) -> None:
    tenant_database = get_tenant_db_manager().get_tenant_database(db_name)
    Base.metadata.create_all(bind=tenant_database.engine)
    with tenant_database.engine.begin() as conn:
        conn.execute(text("SELECT 1"))


def provision_tenant_database(platform_database_url: str, gym_name: str) -> TenantProvisionResult:
    db_name = slugify_database_name(gym_name)
    tenant_url = tenant_url_from_platform_url(platform_database_url, db_name)
    created_database = False

    if platform_database_url.startswith("postgresql"):
        created_database = create_postgres_database_if_missing(platform_database_url, db_name)
        initialize_tenant_schema_by_name(db_name)
    else:
        initialize_tenant_schema_by_name(db_name)

    return TenantProvisionResult(db_name=db_name, database_url=tenant_url, created_database=created_database)
