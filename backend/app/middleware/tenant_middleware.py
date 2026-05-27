from fastapi import Request
from fastapi.responses import JSONResponse

from app.platform.database import PlatformSessionLocal
from app.services.platform_service import (
    ExpiredTenantError,
    InvalidTenantDatabaseError,
    InvalidTenantError,
    get_tenant_by_subdomain,
)
from app.subscriptions.service import log_access

RESERVED_SUBDOMAINS = {"", "www", "api", "admin", "localhost", "127"}


def extract_subdomain_from_host(host: str) -> str | None:
    hostname = host.split(":")[0].lower()
    parts = hostname.split(".")
    if hostname in {"localhost", "127.0.0.1"} or len(parts) < 3:
        return None
    subdomain = parts[0]
    return None if subdomain in RESERVED_SUBDOMAINS else subdomain


def extract_subdomain_from_request(request: Request) -> str | None:
    explicit = request.headers.get("X-Tenant-Subdomain")
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        try:
            from app.auth.security import decode_access_token

            payload = decode_access_token(auth_header.split(" ", 1)[1])
            if payload.get("subdomain"):
                token_subdomain = str(payload["subdomain"]).lower()
                if explicit and explicit.strip().lower() != token_subdomain:
                    raise PermissionError("Tenant header does not match token")
                return token_subdomain
        except PermissionError:
            raise
        except Exception:
            return None

    if explicit:
        return explicit.strip().lower()

    return extract_subdomain_from_host(request.headers.get("host", ""))


async def tenant_middleware(request: Request, call_next):
    path = request.url.path
    if not path.startswith("/api/") or path.startswith("/api/platform") or path in {"/api/health"}:
        return await call_next(request)

    try:
        subdomain = extract_subdomain_from_request(request)
    except PermissionError:
        return JSONResponse(status_code=403, content={"detail": "Tenant token mismatch"})
    if not subdomain:
        return await call_next(request)

    db = PlatformSessionLocal()
    try:
        tenant = get_tenant_by_subdomain(db, subdomain)
        request.state.tenant = tenant.as_request_state()
        log_access(db, tenant.gym_id, f"{request.method} {path}", "Allowed", request.client.host if request.client else None)
    except InvalidTenantError:
        log_access(db, None, f"{request.method} {path}", "Invalid Tenant", request.client.host if request.client else None)
        return JSONResponse(status_code=404, content={"detail": "Invalid Gym Portal"})
    except ExpiredTenantError:
        tenant_record = None
        try:
            from app.platform.models import Gym

            tenant_record = db.query(Gym).filter(Gym.subdomain == subdomain).first()
        except Exception:
            tenant_record = None
        log_access(db, tenant_record.id if tenant_record else None, f"{request.method} {path}", "Blocked", request.client.host if request.client else None)
        return JSONResponse(status_code=402, content={"message": "Subscription Expired. Contact Administrator."})
    except InvalidTenantDatabaseError:
        return JSONResponse(status_code=500, content={"detail": "Invalid tenant database mapping"})
    finally:
        db.close()

    response = await call_next(request)
    return response
