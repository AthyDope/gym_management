from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, get_current_user
from app.database.database import get_db
from app.models.models import Member, Payment, TrialMember
from app.platform.database import get_platform_db
from app.platform.models import Gym, Subscription, SubscriptionPayment

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def time_ago(value: datetime | date | None) -> str:
    if not value:
        return "recently"
    if isinstance(value, date) and not isinstance(value, datetime):
        value = datetime.combine(value, datetime.min.time())
    delta = datetime.utcnow() - value
    if delta.days > 0:
        return f"{delta.days}d ago"
    hours = delta.seconds // 3600
    if hours > 0:
        return f"{hours} hr ago"
    minutes = max(delta.seconds // 60, 1)
    return f"{minutes} min ago"


def item(item_id: str, text: str, item_type: str, created_at=None, link: str | None = None) -> dict:
    return {
        "id": item_id,
        "text": text,
        "time": time_ago(created_at),
        "type": item_type,
        "link": link,
        "created_at": created_at.isoformat() if hasattr(created_at, "isoformat") else None,
    }


def super_admin_notifications(db: Session) -> list[dict]:
    today = date.today()
    alerts: list[dict] = []

    expired_count = db.query(Gym).filter(Gym.gym_status == "Expired").count()
    if expired_count:
        alerts.append(item("platform-expired-gyms", f"{expired_count} gyms are expired", "error", datetime.utcnow(), "/admin/subscriptions"))

    expiring_gyms = db.query(Gym).join(Subscription, Subscription.gym_id == Gym.id).filter(
        Gym.gym_status == "Active",
        Subscription.subscription_expiry <= today + timedelta(days=7),
        Subscription.subscription_expiry >= today,
    ).limit(3).all()
    for gym in expiring_gyms:
        alerts.append(item(f"gym-expiring-{gym.id}", f"{gym.gym_name} subscription expires on {gym.subscription.subscription_expiry}", "warn", gym.subscription.updated_at, "/admin/subscriptions"))

    recent_gyms = db.query(Gym).filter(Gym.created_at >= datetime.utcnow() - timedelta(days=1)).order_by(Gym.created_at.desc()).limit(3).all()
    for gym in recent_gyms:
        alerts.append(item(f"gym-new-{gym.id}", f"New gym onboarded: {gym.gym_name}", "success", gym.created_at, "/admin/gyms"))

    recent_payment = db.query(SubscriptionPayment).filter(
        SubscriptionPayment.payment_status == "Paid",
        SubscriptionPayment.payment_date >= datetime.utcnow() - timedelta(days=1),
    ).order_by(SubscriptionPayment.payment_date.desc()).first()
    if recent_payment and recent_payment.gym:
        alerts.append(item(f"platform-payment-{recent_payment.id}", f"Subscription payment received from {recent_payment.gym.gym_name}", "success", recent_payment.payment_date, "/admin/subscriptions"))

    return alerts[:8]


def tenant_notifications(db: Session, role: str) -> list[dict]:
    today = date.today()
    now = datetime.utcnow()
    alerts: list[dict] = []

    expiring = db.query(Member).filter(
        Member.expiry_date >= today,
        Member.expiry_date <= today + timedelta(days=7),
        Member.membership_status == "Active",
    ).order_by(Member.expiry_date.asc()).limit(3).all()
    for member in expiring:
        label = "today" if member.expiry_date == today else f"on {member.expiry_date}"
        alerts.append(item(f"member-expiring-{member.id}", f"Membership expiring for {member.full_name} {label}", "warn", datetime.combine(member.expiry_date, datetime.min.time()), f"/members/{member.id}"))

    expired_today = db.query(Member).filter(Member.expiry_date == today).count()
    if expired_today:
        alerts.append(item("members-expired-today", f"{expired_today} memberships expire today", "error", now, "/expiring"))

    new_members = db.query(Member).filter(Member.created_at >= now - timedelta(days=1)).order_by(Member.created_at.desc()).limit(3).all()
    for member in new_members:
        alerts.append(item(f"member-new-{member.id}", f"New member {member.full_name} enrolled", "success", member.created_at, f"/members/{member.id}"))

    pending_payments = db.query(Payment).filter(Payment.payment_status == "Pending").count()
    if pending_payments and role == "GYM_OWNER":
        alerts.append(item("pending-payments", f"{pending_payments} pending payment invoices", "warn", now, "/payments"))

    try:
        trials = db.query(TrialMember).filter(
            TrialMember.status == "Active",
            TrialMember.expiry_date >= today,
            TrialMember.expiry_date <= today + timedelta(days=2),
        ).order_by(TrialMember.expiry_date.asc()).limit(3).all()
        for trial in trials:
            alerts.append(item(f"trial-expiring-{trial.id}", f"Trial expiring for {trial.name}", "warn", trial.updated_at or trial.created_at, "/crm/trials"))
    except Exception:
        pass

    return alerts[:8]


@router.get("")
def get_notifications(
    current_user: AuthContext = Depends(get_current_user),
    tenant_db: Session = Depends(get_db),
    platform_db: Session = Depends(get_platform_db),
):
    if current_user.role == "SUPER_ADMIN":
        notifications = super_admin_notifications(platform_db)
    else:
        notifications = tenant_notifications(tenant_db, current_user.role)
    return {"count": len(notifications), "notifications": notifications}
