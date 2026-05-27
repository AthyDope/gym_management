from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles, require_super_admin
from app.platform.database import get_platform_db
from app.platform.models import BillingHistory, Gym, Subscription, SubscriptionPayment, TenantAccessLog
from app.subscriptions.service import (
    GYM_STATUSES,
    PAYMENT_METHODS,
    platform_revenue_summary,
    renew_subscription,
    run_subscription_expiry_check,
    set_gym_access_status,
    subscription_health,
)

router = APIRouter(prefix="/api/platform/subscriptions", tags=["subscriptions"])


class SubscriptionStatusPayload(BaseModel):
    gym_status: str
    notes: Optional[str] = None


class RenewalPayload(BaseModel):
    monthly_price: float
    payment_method: str
    subscription_start: date
    subscription_expiry: date
    transaction_reference: Optional[str] = None


@router.get("")
def list_subscriptions(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    rows = db.query(Gym).outerjoin(Subscription).order_by(Gym.created_at.desc()).all()
    result = []
    for gym in rows:
        revenue = sum(payment.amount for payment in gym.subscription_payments if payment.payment_status == "Paid")
        health = subscription_health(gym)
        result.append({
            "gym_id": gym.id,
            "gym_name": gym.gym_name,
            "subdomain": gym.subdomain,
            "gym_status": gym.gym_status,
            "owner_email": gym.owner.email if gym.owner else None,
            "monthly_price": gym.subscription.monthly_price if gym.subscription else 0,
            "subscription_start": gym.subscription.subscription_start if gym.subscription else None,
            "subscription_expiry": gym.subscription.subscription_expiry if gym.subscription else None,
            "next_billing_date": gym.subscription.next_billing_date if gym.subscription else None,
            "subscription_status": gym.subscription.subscription_status if gym.subscription else None,
            "days_remaining": health["days_remaining"],
            "warning": health["warning"],
            "revenue_generated": round(float(revenue), 2),
        })
    return result


@router.get("/analytics")
def subscription_analytics(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    summary = platform_revenue_summary(db)
    revenue_rows = db.query(
        extract("year", SubscriptionPayment.payment_date).label("year"),
        extract("month", SubscriptionPayment.payment_date).label("month"),
        func.sum(SubscriptionPayment.amount).label("amount"),
    ).filter(SubscriptionPayment.payment_status == "Paid").group_by("year", "month").order_by("year", "month").all()
    status_rows = db.query(Gym.gym_status, func.count(Gym.id)).group_by(Gym.gym_status).all()
    return {
        **summary,
        "monthly_revenue": [
            {"month": f"{int(row.year)}-{int(row.month):02d}", "revenue": round(float(row.amount or 0), 2)}
            for row in revenue_rows
        ],
        "status_breakdown": [{"status": status_name, "count": int(count)} for status_name, count in status_rows],
    }


@router.get("/me")
def my_subscription(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_platform_db),
):
    gym = db.query(Gym).filter(Gym.id == current_user.gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    return subscription_health(gym)


@router.post("/run-expiry-check")
def run_expiry_check_now(
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    return run_subscription_expiry_check(db)


@router.get("/{gym_id}")
def subscription_detail(
    gym_id: int,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    return {
        "gym": {
            "id": gym.id,
            "gym_name": gym.gym_name,
            "subdomain": gym.subdomain,
            "gym_status": gym.gym_status,
            "owner_email": gym.owner.email if gym.owner else None,
        },
        "subscription": {
            "monthly_price": gym.subscription.monthly_price if gym.subscription else 0,
            "subscription_start": gym.subscription.subscription_start if gym.subscription else None,
            "subscription_expiry": gym.subscription.subscription_expiry if gym.subscription else None,
            "next_billing_date": gym.subscription.next_billing_date if gym.subscription else None,
            "subscription_status": gym.subscription.subscription_status if gym.subscription else None,
        },
        "payments": [
            {
                "id": row.id,
                "amount": row.amount,
                "payment_method": row.payment_method,
                "transaction_reference": row.transaction_reference,
                "payment_status": row.payment_status,
                "payment_date": row.payment_date,
            }
            for row in db.query(SubscriptionPayment).filter(SubscriptionPayment.gym_id == gym_id).order_by(SubscriptionPayment.payment_date.desc()).all()
        ],
        "billing_history": [
            {
                "id": row.id,
                "event_type": row.event_type,
                "previous_status": row.previous_status,
                "new_status": row.new_status,
                "amount": row.amount,
                "payment_method": row.payment_method,
                "transaction_reference": row.transaction_reference,
                "notes": row.notes,
                "created_at": row.created_at,
            }
            for row in db.query(BillingHistory).filter(BillingHistory.gym_id == gym_id).order_by(BillingHistory.created_at.desc()).all()
        ],
        "access_logs": [
            {
                "id": row.id,
                "access_type": row.access_type,
                "access_status": row.access_status,
                "ip_address": row.ip_address,
                "created_at": row.created_at,
            }
            for row in db.query(TenantAccessLog).filter(TenantAccessLog.gym_id == gym_id).order_by(TenantAccessLog.created_at.desc()).limit(50).all()
        ],
    }


@router.post("/{gym_id}/renew")
def renew_gym_subscription(
    gym_id: int,
    payload: RenewalPayload,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    if payload.payment_method not in PAYMENT_METHODS:
        raise HTTPException(status_code=400, detail="Payment method must be UPI, Cash, or Card")
    if payload.monthly_price <= 0:
        raise HTTPException(status_code=400, detail="Monthly price must be greater than zero")
    if payload.subscription_expiry < payload.subscription_start:
        raise HTTPException(status_code=400, detail="Expiry date must be after start date")
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    renew_subscription(
        db,
        gym,
        payload.monthly_price,
        payload.payment_method,
        payload.subscription_start,
        payload.subscription_expiry,
        payload.transaction_reference,
    )
    db.commit()
    return {"message": "Subscription renewed and gym access restored"}


@router.patch("/{gym_id}/status")
def update_subscription_status(
    gym_id: int,
    payload: SubscriptionStatusPayload,
    admin: AuthContext = Depends(require_super_admin),
    db: Session = Depends(get_platform_db),
):
    if payload.gym_status not in GYM_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid gym status")
    gym = db.query(Gym).filter(Gym.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym not found")
    set_gym_access_status(db, gym, payload.gym_status, payload.notes)
    db.commit()
    return {"message": "Gym access status updated"}
