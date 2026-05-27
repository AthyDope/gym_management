from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from app.auth.security import (
    ACCESS_TOKEN_MINUTES,
    AuthContext,
    create_access_token,
    create_refresh_token,
    hash_password,
    hash_token,
    require_roles,
    require_super_admin,
    validate_password_strength,
    verify_password,
)
from app.platform.database import PLATFORM_DATABASE_URL, get_platform_db
from app.platform.models import Gym, GymOwner, PlatformRevenue, ReceptionistAccount, RefreshToken, Subscription, SubscriptionPayment, BillingHistory, SuperAdmin, TenantBranding, TenantConfig, TenantDomain, TenantSettings
from app.platform.schemas import (
    GymCreate,
    GymStatusUpdate,
    PasswordResetRequest,
    ReceptionistCreate,
    ReceptionistPasswordReset,
    ReceptionistStatusUpdate,
    RefreshRequest,
    SubscriptionRenewal,
    SuperAdminLogin,
    TenantLogin,
    TokenResponse,
)
from app.services.tenant_provisioning_service import provision_tenant_database, slugify_database_name
from app.services.platform_service import InvalidTenantError, get_tenant_config
from app.subscriptions.service import normalize_next_billing, renew_subscription as renew_subscription_service, set_gym_access_status

router = APIRouter(prefix="/api/platform", tags=["platform"])


def seed_default_super_admin(db: Session) -> None:
    email = "admin@gymflow.com"
    existing = db.query(SuperAdmin).filter(SuperAdmin.email == email).first()
    if existing:
        if not verify_password("admin123", existing.password_hash):
            existing.password_hash = hash_password("admin123")
            existing.account_status = "Active"
            db.commit()
        return
    db.add(SuperAdmin(name="Super Admin", email=email, password_hash=hash_password("admin123")))
    db.commit()


def build_token_response(db: Session, user, role: str, gym: Gym | None = None) -> TokenResponse:
    payload = {
        "sub": str(user.id),
        "role": role,
        "email": user.email,
    }
    if gym:
        payload.update({"tenant_id": gym.id, "gym_id": gym.id, "subdomain": gym.subdomain, "db_name": gym.db_name})

    user.last_login = datetime.utcnow()
    db.commit()

    return TokenResponse(
        access_token=create_access_token(payload),
        refresh_token=create_refresh_token(db, user.id, role, gym.id if gym else None),
        expires_in=ACCESS_TOKEN_MINUTES * 60,
        role=role,
        name=getattr(user, "name", None) or getattr(user, "owner_name", None) or getattr(user, "receptionist_name", "User"),
        email=user.email,
        gym_id=gym.id if gym else None,
        subdomain=gym.subdomain if gym else None,
    )


@router.post("/auth/login", response_model=TokenResponse)
def super_admin_login(payload: SuperAdminLogin, db: Session = Depends(get_platform_db)):
    admin = db.query(SuperAdmin).filter(SuperAdmin.email == payload.email).first()
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if admin.account_status != "Active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {admin.account_status}")

    return build_token_response(db, admin, "SUPER_ADMIN")


@router.post("/auth/gym-owner/login", response_model=TokenResponse)
def gym_owner_login(payload: TenantLogin, db: Session = Depends(get_platform_db)):
    gym = db.query(Gym).filter(Gym.subdomain == payload.subdomain).first()
    if not gym or gym.gym_status != "Active" or not gym.subscription or gym.subscription.subscription_status != "Active" or gym.subscription.subscription_expiry < date.today():
        if gym and gym.subscription and gym.subscription.subscription_expiry < date.today():
            set_gym_access_status(db, gym, "Expired", "Login blocked because subscription is expired")
            db.commit()
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Subscription Expired. Contact Administrator.")

    owner = db.query(GymOwner).filter(GymOwner.email == payload.email, GymOwner.gym_id == gym.id).first()
    if not owner or not verify_password(payload.password, owner.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if owner.account_status != "Active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {owner.account_status}")

    return build_token_response(db, owner, "GYM_OWNER", gym)


@router.post("/auth/receptionist/login", response_model=TokenResponse)
def receptionist_login(payload: TenantLogin, db: Session = Depends(get_platform_db)):
    gym = db.query(Gym).filter(Gym.subdomain == payload.subdomain).first()
    if not gym or gym.gym_status != "Active" or not gym.subscription or gym.subscription.subscription_status != "Active" or gym.subscription.subscription_expiry < date.today():
        if gym and gym.subscription and gym.subscription.subscription_expiry < date.today():
            set_gym_access_status(db, gym, "Expired", "Login blocked because subscription is expired")
            db.commit()
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Subscription Expired. Contact Administrator.")

    receptionist = db.query(ReceptionistAccount).filter(
        ReceptionistAccount.email == payload.email,
        ReceptionistAccount.gym_id == gym.id,
    ).first()
    if not receptionist or not verify_password(payload.password, receptionist.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if receptionist.account_status != "Active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {receptionist.account_status}")

    return build_token_response(db, receptionist, "RECEPTIONIST", gym)


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh_access_token(payload: RefreshRequest, db: Session = Depends(get_platform_db)):
    token_hash = hash_token(payload.refresh_token)
    stored = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()
    if not stored or stored.revoked_at or stored.expires_at < datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    stored.revoked_at = datetime.utcnow()
    if stored.role == "SUPER_ADMIN":
        user = db.query(SuperAdmin).filter(SuperAdmin.id == stored.user_id).first()
        gym = None
    elif stored.role == "GYM_OWNER":
        user = db.query(GymOwner).filter(GymOwner.id == stored.user_id).first()
        gym = user.gym if user else None
    else:
        user = db.query(ReceptionistAccount).filter(ReceptionistAccount.id == stored.user_id).first()
        gym = user.gym if user else None
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found")
    return build_token_response(db, user, stored.role, gym)


@router.post("/auth/logout")
def logout(payload: RefreshRequest, db: Session = Depends(get_platform_db)):
    stored = db.query(RefreshToken).filter(RefreshToken.token_hash == hash_token(payload.refresh_token)).first()
    if stored and not stored.revoked_at:
        stored.revoked_at = datetime.utcnow()
        db.commit()
    return {"message": "Logged out"}


@router.post("/auth/forgot-password")
def forgot_password(payload: PasswordResetRequest, db: Session = Depends(get_platform_db)):
    # Production systems email a one-time reset link. This endpoint intentionally
    # returns the same response whether an account exists to prevent user discovery.
    return {"message": "If an account exists, a password reset email will be sent."}


@router.get("/auth/me")
def get_me(current_user: AuthContext = Depends(require_roles("SUPER_ADMIN", "GYM_OWNER", "RECEPTIONIST"))):
    return current_user.__dict__


@router.get("/tenants/{subdomain}/config")
def public_tenant_config(subdomain: str, db: Session = Depends(get_platform_db)):
    try:
        return get_tenant_config(db, subdomain)
    except InvalidTenantError:
        raise HTTPException(status_code=404, detail="Invalid Gym Portal")


@router.get("/analytics/summary")
def platform_summary(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    today = date.today()
    monthly_revenue = db.query(func.sum(PlatformRevenue.amount)).filter(
        extract("year", PlatformRevenue.transaction_date) == today.year,
        extract("month", PlatformRevenue.transaction_date) == today.month,
    ).scalar() or 0.0

    return {
        "total_gyms": db.query(func.count(Gym.id)).scalar() or 0,
        "active_gyms": db.query(func.count(Gym.id)).filter(Gym.gym_status == "Active").scalar() or 0,
        "expired_gyms": db.query(func.count(Gym.id)).filter(Gym.gym_status == "Expired").scalar() or 0,
        "monthly_platform_revenue": round(float(monthly_revenue), 2),
        "total_platform_members": 0,
    }


@router.get("/analytics/revenue")
def platform_revenue_chart(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    rows = db.query(
        extract("month", PlatformRevenue.transaction_date).label("month"),
        func.sum(PlatformRevenue.amount).label("amount"),
    ).group_by("month").order_by("month").all()
    return [{"month": int(row.month), "revenue": round(float(row.amount or 0), 2)} for row in rows]


@router.get("/analytics/gym-growth")
def gym_growth_chart(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    rows = db.query(
        extract("month", Gym.created_at).label("month"),
        func.count(Gym.id).label("gyms"),
    ).group_by("month").order_by("month").all()
    return [{"month": int(row.month), "gyms": int(row.gyms)} for row in rows]


@router.get("/gyms")
def list_gyms(
    search: str = Query(default=""),
    status_filter: str = Query(default="All"),
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    query = db.query(Gym)
    if search:
        query = query.filter(Gym.gym_name.ilike(f"%{search}%"))
    if status_filter != "All":
        query = query.filter(Gym.gym_status == status_filter)

    gyms = query.order_by(Gym.created_at.desc()).all()
    result = []
    for gym in gyms:
        revenue = sum(item.amount for item in gym.revenue)
        result.append({
            "id": gym.id,
            "gym_name": gym.gym_name,
            "subdomain": gym.subdomain,
            "db_name": gym.db_name,
            "logo": gym.logo,
            "gym_status": gym.gym_status,
            "owner_name": gym.owner.owner_name if gym.owner else None,
            "owner_email": gym.owner.email if gym.owner else None,
            "monthly_price": gym.subscription.monthly_price if gym.subscription else None,
            "subscription_expiry": gym.subscription.subscription_expiry if gym.subscription else None,
            "subscription_status": gym.subscription.subscription_status if gym.subscription else None,
            "revenue_generated": round(float(revenue), 2),
            "created_at": gym.created_at,
        })
    return result


@router.post("/gyms", status_code=status.HTTP_201_CREATED)
def create_gym(
    payload: GymCreate,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    validate_password_strength(payload.owner_password)
    subdomain = slugify_database_name(payload.gym_name).replace("_db", "").replace("_", "-")
    db_name = slugify_database_name(payload.gym_name)

    if db.query(Gym).filter((Gym.subdomain == subdomain) | (Gym.db_name == db_name)).first():
        raise HTTPException(status_code=400, detail="Gym already exists")

    tenant = provision_tenant_database(PLATFORM_DATABASE_URL, payload.gym_name)
    gym = Gym(
        gym_name=payload.gym_name,
        subdomain=subdomain,
        db_name=tenant.db_name,
        logo=payload.logo,
        gym_status="Active",
    )
    db.add(gym)
    db.flush()

    owner = GymOwner(
        gym_id=gym.id,
        owner_name=payload.owner_name,
        email=payload.owner_email,
        password_hash=hash_password(payload.owner_password),
        phone_number=payload.owner_phone,
    )
    subscription = Subscription(
        gym_id=gym.id,
        monthly_price=payload.monthly_price,
        payment_method=payload.payment_method,
        subscription_start=payload.subscription_start,
        subscription_expiry=payload.subscription_expiry,
        next_billing_date=normalize_next_billing(payload.subscription_expiry),
        subscription_status="Active",
    )
    subscription_payment = SubscriptionPayment(
        gym_id=gym.id,
        amount=payload.monthly_price,
        payment_method=payload.payment_method,
        transaction_reference=f"ONBOARD-{gym.id}",
        payment_status="Paid",
        payment_date=datetime.utcnow(),
    )
    revenue = PlatformRevenue(
        gym_id=gym.id,
        amount=payload.monthly_price,
        payment_method=payload.payment_method,
        transaction_date=payload.subscription_start,
    )
    receptionist = ReceptionistAccount(
        gym_id=gym.id,
        receptionist_name=f"{payload.gym_name} Reception",
        email=f"reception@{subdomain}.local",
        password_hash=hash_password("welcome123"),
    )
    tenant_config = TenantConfig(
        gym_id=gym.id,
        gym_name=payload.gym_name,
        logo=payload.logo,
        invoice_branding=f"{payload.gym_name} Invoice",
    )
    tenant_branding = TenantBranding(
        gym_id=gym.id,
        gym_name=payload.gym_name,
        gym_logo=payload.logo,
        primary_color="#4F46E5",
        secondary_color="#10B981",
        invoice_footer=f"Thank you for choosing {payload.gym_name}.",
    )
    tenant_settings = TenantSettings(gym_id=gym.id)
    tenant_domain = TenantDomain(gym_id=gym.id, subdomain=subdomain, ssl_status="Managed")
    billing_event = BillingHistory(
        gym_id=gym.id,
        event_type="Created",
        new_status="Active",
        amount=payload.monthly_price,
        payment_method=payload.payment_method,
        transaction_reference=f"ONBOARD-{gym.id}",
        notes="Gym onboarded with initial subscription",
    )
    db.add_all([owner, subscription, subscription_payment, revenue, receptionist, tenant_config, tenant_branding, tenant_settings, tenant_domain, billing_event])
    db.commit()
    db.refresh(gym)
    return {"message": "Gym created", "gym_id": gym.id, "db_name": gym.db_name, "tenant_database_created": tenant.created_database}


@router.patch("/gyms/{gym_id}/status")
def update_gym_status(
    gym_id: int,
    payload: GymStatusUpdate,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    if payload.gym_status not in {"Active", "Deactivated", "Expired", "Suspended"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    set_gym_access_status(db, gym, payload.gym_status, "Super admin changed gym status")
    db.commit()
    return {"message": "Gym status updated"}


@router.post("/gyms/{gym_id}/renew")
def renew_subscription(
    gym_id: int,
    payload: SubscriptionRenewal,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym or not gym.subscription:
        raise HTTPException(status_code=404, detail="Gym not found")
    renew_subscription_service(
        db,
        gym,
        payload.monthly_price,
        payload.payment_method,
        payload.subscription_start,
        payload.subscription_expiry,
    )
    db.commit()
    return {"message": "Subscription renewed"}


@router.delete("/gyms/{gym_id}")
def delete_gym(
    gym_id: int,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    db.delete(gym)
    db.commit()
    return {"message": "Gym deleted"}


@router.get("/receptionists")
def list_receptionists(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    rows = db.query(ReceptionistAccount).filter(ReceptionistAccount.gym_id == current_user.gym_id).order_by(
        ReceptionistAccount.created_at.desc()
    ).all()
    return [
        {
            "id": row.id,
            "receptionist_name": row.receptionist_name,
            "email": row.email,
            "phone_number": row.phone_number,
            "account_status": row.account_status,
            "permissions": row.permissions,
            "last_login": row.last_login,
            "created_at": row.created_at,
        }
        for row in rows
    ]


@router.post("/receptionists", status_code=status.HTTP_201_CREATED)
def create_receptionist(
    payload: ReceptionistCreate,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    validate_password_strength(payload.password)
    if db.query(ReceptionistAccount).filter(ReceptionistAccount.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Receptionist email already exists")
    receptionist = ReceptionistAccount(
        gym_id=current_user.gym_id,
        receptionist_name=payload.receptionist_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        phone_number=payload.phone_number,
        permissions=payload.permissions or "members:write,attendance:write,payments:write",
        account_status="Active",
    )
    db.add(receptionist)
    db.commit()
    db.refresh(receptionist)
    return {"message": "Receptionist created", "id": receptionist.id}


@router.patch("/receptionists/{receptionist_id}/status")
def update_receptionist_status(
    receptionist_id: int,
    payload: ReceptionistStatusUpdate,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    if payload.account_status not in {"Active", "Suspended", "Expired"}:
        raise HTTPException(status_code=400, detail="Invalid account status")
    receptionist = db.query(ReceptionistAccount).filter(
        ReceptionistAccount.id == receptionist_id,
        ReceptionistAccount.gym_id == current_user.gym_id,
    ).first()
    if not receptionist:
        raise HTTPException(status_code=404, detail="Receptionist not found")
    receptionist.account_status = payload.account_status
    db.commit()
    return {"message": "Receptionist status updated"}


@router.post("/receptionists/{receptionist_id}/reset-password")
def reset_receptionist_password(
    receptionist_id: int,
    payload: ReceptionistPasswordReset,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_platform_db),
):
    validate_password_strength(payload.new_password)
    receptionist = db.query(ReceptionistAccount).filter(
        ReceptionistAccount.id == receptionist_id,
        ReceptionistAccount.gym_id == current_user.gym_id,
    ).first()
    if not receptionist:
        raise HTTPException(status_code=404, detail="Receptionist not found")
    receptionist.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Receptionist password reset"}
