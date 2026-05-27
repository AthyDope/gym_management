from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database.database_manager import get_tenant_db_manager


def open_tenant_session(db_name: str) -> Session:
    return get_tenant_db_manager().get_session(db_name)


def tenant_health_check(db_name: str) -> bool:
    session = open_tenant_session(db_name)
    try:
        session.execute(text("SELECT 1"))
        return True
    finally:
        session.close()
