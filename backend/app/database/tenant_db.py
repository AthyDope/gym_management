from fastapi import Request

from app.database.database_manager import get_tenant_db_manager


def get_tenant_db(request: Request):
    tenant_context = getattr(request.state, "tenant", None)
    if not tenant_context:
        raise RuntimeError("Tenant context is missing")

    db = get_tenant_db_manager().get_session(tenant_context["db_name"])
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
