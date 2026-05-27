from dataclasses import dataclass
from datetime import date
from typing import Optional

from sqlalchemy.orm import Session

from app.branding.service import branding_payload, ensure_branding_records
from app.platform.models import Gym, TenantConfig
from app.subscriptions.service import expire_gym


@dataclass
class TenantContext:
    gym_id: int
    gym_name: str
    subdomain: str
    db_name: str
    logo: Optional[str]
    gym_status: str
    subscription_status: Optional[str]
    subscription_expiry: Optional[date]

    def as_request_state(self) -> dict:
        return {
            "gym_id": self.gym_id,
            "gym_name": self.gym_name,
            "subdomain": self.subdomain,
            "db_name": self.db_name,
            "logo": self.logo,
            "gym_status": self.gym_status,
            "subscription_status": self.subscription_status,
            "subscription_expiry": self.subscription_expiry.isoformat() if self.subscription_expiry else None,
        }


class InvalidTenantError(Exception):
    pass


class ExpiredTenantError(Exception):
    pass


class InvalidTenantDatabaseError(Exception):
    pass


def get_tenant_by_subdomain(db: Session, subdomain: str) -> TenantContext:
    gym = db.query(Gym).filter(Gym.subdomain == subdomain).first()
    if not gym:
        raise InvalidTenantError("Invalid Gym Portal")
    if not gym.db_name:
        raise InvalidTenantDatabaseError("Invalid tenant database mapping")

    subscription_status = gym.subscription.subscription_status if gym.subscription else None
    subscription_expiry = gym.subscription.subscription_expiry if gym.subscription else None
    if gym.gym_status != "Active" or subscription_status != "Active":
        raise ExpiredTenantError("Subscription Expired")
    if subscription_expiry and subscription_expiry < date.today():
        expire_gym(db, gym, "Tenant middleware request detected expired subscription")
        db.commit()
        raise ExpiredTenantError("Subscription Expired")

    return TenantContext(
        gym_id=gym.id,
        gym_name=gym.gym_name,
        subdomain=gym.subdomain,
        db_name=gym.db_name,
        logo=gym.logo,
        gym_status=gym.gym_status,
        subscription_status=subscription_status,
        subscription_expiry=subscription_expiry,
    )


def get_tenant_config(db: Session, subdomain: str) -> dict:
    gym = db.query(Gym).filter(Gym.subdomain == subdomain).first()
    if not gym:
        raise InvalidTenantError("Invalid Gym Portal")
    ensure_branding_records(db, gym)
    db.commit()
    db.refresh(gym)
    payload = branding_payload(gym)
    config = db.query(TenantConfig).filter(TenantConfig.gym_id == gym.id).first()
    payload["invoice_branding"] = payload["invoice_footer"] or (config.invoice_branding if config else None)
    payload["theme_primary"] = payload["primary_color"]
    payload["theme_accent"] = payload["secondary_color"]
    return payload
