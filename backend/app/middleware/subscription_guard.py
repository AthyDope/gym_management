from fastapi import HTTPException, Request, status
from sqlalchemy.orm import Session

from app.platform.database import PlatformSessionLocal
from app.platform.models import Gym


def validate_tenant_subscription(subdomain: str) -> None:
    db: Session = PlatformSessionLocal()
    try:
        gym = db.query(Gym).filter(Gym.subdomain == subdomain).first()
        if not gym:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gym tenant not found")
        if gym.gym_status != "Active" or not gym.subscription or gym.subscription.subscription_status != "Active":
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Subscription Expired. Contact Administrator.",
            )
    finally:
        db.close()


async def subscription_guard(request: Request, call_next):
    tenant = request.headers.get("X-Tenant-Subdomain")
    auth_header = request.headers.get("authorization")
    if not tenant and auth_header and auth_header.lower().startswith("bearer "):
        try:
            from app.auth.security import decode_access_token

            payload = decode_access_token(auth_header.split(" ", 1)[1])
            tenant = payload.get("subdomain")
        except Exception:
            tenant = None
    if tenant and request.url.path.startswith("/api/"):
        validate_tenant_subscription(tenant)
    return await call_next(request)
