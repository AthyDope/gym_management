from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles, require_super_admin
from app.branding.service import branding_payload, ensure_branding_records, save_branding_upload, validate_hex_color
from app.platform.database import get_platform_db
from app.platform.models import Gym, TenantDomain

router = APIRouter(prefix="/api/platform/branding", tags=["branding"])


class BrandingUpdate(BaseModel):
    gym_name: str
    primary_color: str
    secondary_color: str
    invoice_footer: Optional[str] = None
    timezone: str = "Asia/Kolkata"
    currency: str = "INR"
    date_format: str = "DD/MM/YYYY"
    dashboard_preferences: str = "{}"
    custom_domain: Optional[str] = None


def _current_gym(db: Session, current_user: AuthContext) -> Gym:
    gym = db.query(Gym).filter(Gym.id == current_user.gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    ensure_branding_records(db, gym)
    db.commit()
    db.refresh(gym)
    return gym


@router.get("/me")
def get_my_branding(
    request: Request,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_platform_db),
):
    return branding_payload(_current_gym(db, current_user), str(request.base_url).rstrip("/"))


@router.patch("/me")
def update_my_branding(
    payload: BrandingUpdate,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    validate_hex_color(payload.primary_color, "Primary color")
    validate_hex_color(payload.secondary_color, "Secondary color")
    gym = _current_gym(db, current_user)
    branding, settings, domain = ensure_branding_records(db, gym)
    gym.gym_name = payload.gym_name.strip()
    branding.gym_name = payload.gym_name.strip()
    branding.primary_color = payload.primary_color
    branding.secondary_color = payload.secondary_color
    branding.invoice_footer = payload.invoice_footer
    settings.timezone = payload.timezone
    settings.currency = payload.currency
    settings.date_format = payload.date_format
    settings.dashboard_preferences = payload.dashboard_preferences or "{}"
    domain.custom_domain = payload.custom_domain.strip().lower() if payload.custom_domain else None
    domain.ssl_status = "Pending" if domain.custom_domain else "Managed"
    db.commit()
    return {"message": "Branding updated", "branding": branding_payload(gym)}


@router.post("/me/upload")
async def upload_brand_asset(
    asset_type: str,
    file: UploadFile = File(...),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    if asset_type not in {"logo", "favicon"}:
        raise HTTPException(status_code=400, detail="asset_type must be logo or favicon")
    gym = _current_gym(db, current_user)
    branding, _, _ = ensure_branding_records(db, gym)
    url = await save_branding_upload(file, gym.id, asset_type)
    if asset_type == "logo":
        branding.gym_logo = url
        gym.logo = url
    else:
        branding.favicon = url
    db.commit()
    return {"url": url}


@router.get("/gyms/{gym_id}")
def get_gym_branding(
    gym_id: int,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    ensure_branding_records(db, gym)
    db.commit()
    db.refresh(gym)
    return branding_payload(gym)


@router.get("/domains")
def list_tenant_domains(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    rows = db.query(TenantDomain, Gym).join(Gym, TenantDomain.gym_id == Gym.id).order_by(TenantDomain.created_at.desc()).all()
    return [
        {
            "gym_id": gym.id,
            "gym_name": gym.gym_name,
            "subdomain": domain.subdomain,
            "custom_domain": domain.custom_domain,
            "ssl_status": domain.ssl_status,
            "created_at": domain.created_at,
        }
        for domain, gym in rows
    ]
