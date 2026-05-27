from fastapi import Request
from fastapi.responses import JSONResponse

from app.services.platform_service import ExpiredTenantError, InvalidTenantDatabaseError, InvalidTenantError


async def invalid_tenant_handler(request: Request, exc: InvalidTenantError):
    return JSONResponse(status_code=404, content={"detail": "Invalid Gym Portal"})


async def expired_tenant_handler(request: Request, exc: ExpiredTenantError):
    return JSONResponse(status_code=402, content={"detail": "Subscription Expired"})


async def invalid_tenant_database_handler(request: Request, exc: InvalidTenantDatabaseError):
    return JSONResponse(status_code=500, content={"detail": "Invalid tenant database mapping"})
