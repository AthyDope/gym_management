import os
import re
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.platform.models import Gym, TenantBranding, TenantDomain, TenantSettings

HEX_COLOR = re.compile(r"^#[0-9A-Fa-f]{6}$")
ALLOWED_IMAGE_TYPES = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/x-icon": ".ico"}
MAX_UPLOAD_BYTES = 2 * 1024 * 1024


def ensure_branding_records(db: Session, gym: Gym) -> tuple[TenantBranding, TenantSettings, TenantDomain]:
    branding = gym.branding or TenantBranding(
        gym_id=gym.id,
        gym_name=gym.gym_name,
        gym_logo=gym.logo,
        primary_color="#4F46E5",
        secondary_color="#10B981",
        invoice_footer=f"Thank you for choosing {gym.gym_name}.",
        created_at=datetime.utcnow(),
    )
    settings = gym.settings or TenantSettings(gym_id=gym.id, created_at=datetime.utcnow())
    domain = (
        db.query(TenantDomain).filter(TenantDomain.gym_id == gym.id, TenantDomain.subdomain == gym.subdomain).first()
        or TenantDomain(gym_id=gym.id, subdomain=gym.subdomain, ssl_status="Managed", created_at=datetime.utcnow())
    )
    for record in (branding, settings, domain):
        if record not in db:
            db.add(record)
    db.flush()
    return branding, settings, domain


def validate_hex_color(value: str, field_name: str) -> None:
    if not HEX_COLOR.match(value or ""):
        raise HTTPException(status_code=400, detail=f"{field_name} must be a hex color like #4F46E5")


def branding_payload(gym: Gym, base_url: str | None = None) -> dict:
    branding = gym.branding
    settings = gym.settings
    primary = branding.primary_color if branding else "#4F46E5"
    secondary = branding.secondary_color if branding else "#10B981"
    primary_domain = gym.domains[0] if gym.domains else None
    return {
        "gym_id": gym.id,
        "gym_name": branding.gym_name if branding else gym.gym_name,
        "subdomain": gym.subdomain,
        "logo": branding.gym_logo if branding and branding.gym_logo else gym.logo,
        "favicon": branding.favicon if branding else None,
        "primary_color": primary,
        "secondary_color": secondary,
        "invoice_footer": branding.invoice_footer if branding else None,
        "timezone": settings.timezone if settings else "Asia/Kolkata",
        "currency": settings.currency if settings else "INR",
        "date_format": settings.date_format if settings else "DD/MM/YYYY",
        "dashboard_preferences": settings.dashboard_preferences if settings else "{}",
        "custom_domain": primary_domain.custom_domain if primary_domain else None,
        "ssl_status": primary_domain.ssl_status if primary_domain else "Pending",
        "gym_status": gym.gym_status,
        "subscription_status": gym.subscription.subscription_status if gym.subscription else None,
        "portal_title": f"{branding.gym_name if branding else gym.gym_name} Portal",
        "base_url": base_url,
    }


async def save_branding_upload(file: UploadFile, gym_id: int, asset_type: str) -> str:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Upload must be PNG, JPG, WEBP, or ICO")
    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File must be 2MB or smaller")
    ext = ALLOWED_IMAGE_TYPES[file.content_type]
    safe_type = "favicon" if asset_type == "favicon" else "logo"
    upload_root = Path(os.getenv("UPLOAD_PATH", "uploads")) / "branding" / str(gym_id)
    upload_root.mkdir(parents=True, exist_ok=True)
    filename = f"{safe_type}-{uuid.uuid4().hex[:12]}{ext}"
    path = upload_root / filename
    path.write_bytes(content)
    return f"/uploads/branding/{gym_id}/{filename}"
