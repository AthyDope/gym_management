from datetime import date, datetime, timedelta
from typing import Optional

from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from app.platform.models import (
    BillingHistory,
    Gym,
    GymOwner,
    PlatformRevenue,
    ReceptionistAccount,
    Subscription,
    SubscriptionPayment,
    TenantAccessLog,
)

ACTIVE = "Active"
EXPIRED = "Expired"
SUSPENDED = "Suspended"
CANCELLED = "Cancelled"
DEACTIVATED = "Deactivated"
BLOCKED = "Blocked"
DISABLED = "Disabled"
PAYMENT_METHODS = {"UPI", "Cash", "Card"}
SUBSCRIPTION_STATUSES = {ACTIVE, EXPIRED, SUSPENDED, CANCELLED}
GYM_STATUSES = {ACTIVE, EXPIRED, SUSPENDED, DEACTIVATED}


def normalize_next_billing(expiry: date) -> date:
    return expiry + timedelta(days=1)


def log_access(db: Session, gym_id: Optional[int], access_type: str, access_status: str, ip_address: Optional[str]) -> None:
    db.add(TenantAccessLog(
        gym_id=gym_id,
        access_type=access_type[:80],
        access_status=access_status,
        ip_address=ip_address,
        created_at=datetime.utcnow(),
    ))
    db.commit()


def add_billing_event(
    db: Session,
    gym_id: int,
    event_type: str,
    previous_status: Optional[str] = None,
    new_status: Optional[str] = None,
    amount: Optional[float] = None,
    payment_method: Optional[str] = None,
    transaction_reference: Optional[str] = None,
    notes: Optional[str] = None,
) -> BillingHistory:
    event = BillingHistory(
        gym_id=gym_id,
        event_type=event_type,
        previous_status=previous_status,
        new_status=new_status,
        amount=amount,
        payment_method=payment_method,
        transaction_reference=transaction_reference,
        notes=notes,
        created_at=datetime.utcnow(),
    )
    db.add(event)
    return event


def block_gym_accounts(gym: Gym, status: str = BLOCKED) -> None:
    if gym.owner:
        gym.owner.account_status = status
    for receptionist in gym.receptionists:
        receptionist.account_status = status


def restore_gym_accounts(gym: Gym) -> None:
    if gym.owner and gym.owner.account_status in {BLOCKED, EXPIRED, SUSPENDED, DISABLED}:
        gym.owner.account_status = ACTIVE
    for receptionist in gym.receptionists:
        if receptionist.account_status in {BLOCKED, EXPIRED, SUSPENDED, DISABLED}:
            receptionist.account_status = ACTIVE


def expire_gym(db: Session, gym: Gym, notes: str = "Subscription expired") -> bool:
    if not gym.subscription:
        return False
    if gym.gym_status == EXPIRED and gym.subscription.subscription_status == EXPIRED:
        return False
    previous = gym.subscription.subscription_status
    gym.gym_status = EXPIRED
    gym.subscription.subscription_status = EXPIRED
    gym.subscription.updated_at = datetime.utcnow()
    block_gym_accounts(gym)
    add_billing_event(db, gym.id, "Auto Expired", previous, EXPIRED, notes=notes)
    return True


def run_subscription_expiry_check(db: Session) -> dict:
    today = date.today()
    gyms = (
        db.query(Gym)
        .join(Subscription)
        .filter(Subscription.subscription_expiry < today)
        .filter(Subscription.subscription_status == ACTIVE)
        .all()
    )
    expired_count = 0
    for gym in gyms:
        if expire_gym(db, gym, "Daily APScheduler expiry check"):
            expired_count += 1
    db.commit()
    return {"checked_at": datetime.utcnow().isoformat(), "expired_gyms": expired_count}


def record_subscription_payment(
    db: Session,
    gym: Gym,
    amount: float,
    payment_method: str,
    payment_status: str = "Paid",
    transaction_reference: Optional[str] = None,
) -> SubscriptionPayment:
    payment = SubscriptionPayment(
        gym_id=gym.id,
        amount=amount,
        payment_method=payment_method,
        transaction_reference=transaction_reference,
        payment_status=payment_status,
        payment_date=datetime.utcnow(),
    )
    db.add(payment)
    if payment_status == "Paid":
        db.add(PlatformRevenue(
            gym_id=gym.id,
            amount=amount,
            payment_method=payment_method,
            transaction_date=date.today(),
        ))
    return payment


def renew_subscription(
    db: Session,
    gym: Gym,
    monthly_price: float,
    payment_method: str,
    subscription_start: date,
    subscription_expiry: date,
    transaction_reference: Optional[str] = None,
) -> Subscription:
    previous = gym.subscription.subscription_status if gym.subscription else None
    if not gym.subscription:
        gym.subscription = Subscription(
            gym_id=gym.id,
            monthly_price=monthly_price,
            payment_method=payment_method,
            subscription_start=subscription_start,
            subscription_expiry=subscription_expiry,
            next_billing_date=normalize_next_billing(subscription_expiry),
            subscription_status=ACTIVE,
        )
    else:
        gym.subscription.monthly_price = monthly_price
        gym.subscription.payment_method = payment_method
        gym.subscription.subscription_start = subscription_start
        gym.subscription.subscription_expiry = subscription_expiry
        gym.subscription.next_billing_date = normalize_next_billing(subscription_expiry)
        gym.subscription.subscription_status = ACTIVE
        gym.subscription.updated_at = datetime.utcnow()

    gym.gym_status = ACTIVE
    restore_gym_accounts(gym)
    record_subscription_payment(db, gym, monthly_price, payment_method, "Paid", transaction_reference)
    add_billing_event(
        db,
        gym.id,
        "Renewed",
        previous,
        ACTIVE,
        monthly_price,
        payment_method,
        transaction_reference,
        "Subscription extended and access restored",
    )
    return gym.subscription


def set_gym_access_status(db: Session, gym: Gym, new_status: str, notes: Optional[str] = None) -> None:
    previous = gym.subscription.subscription_status if gym.subscription else gym.gym_status
    gym.gym_status = new_status
    if gym.subscription:
        gym.subscription.subscription_status = ACTIVE if new_status == ACTIVE else new_status
        gym.subscription.updated_at = datetime.utcnow()
    if new_status == ACTIVE:
        restore_gym_accounts(gym)
    else:
        block_gym_accounts(gym, SUSPENDED if new_status == SUSPENDED else BLOCKED)
    add_billing_event(db, gym.id, "Status Changed", previous, new_status, notes=notes)


def subscription_health(gym: Gym) -> dict:
    today = date.today()
    expiry = gym.subscription.subscription_expiry if gym.subscription else None
    days_remaining = (expiry - today).days if expiry else None
    warning = None
    if days_remaining is not None and 0 <= days_remaining <= 7:
        warning = "Subscription expires tomorrow" if days_remaining == 1 else f"Subscription expires in {days_remaining} days"
    return {
        "gym_status": gym.gym_status,
        "subscription_status": gym.subscription.subscription_status if gym.subscription else None,
        "subscription_expiry": expiry,
        "next_billing_date": gym.subscription.next_billing_date if gym.subscription else None,
        "days_remaining": days_remaining,
        "warning": warning,
    }


def platform_revenue_summary(db: Session) -> dict:
    today = date.today()
    monthly_revenue = db.query(func.sum(SubscriptionPayment.amount)).filter(
        SubscriptionPayment.payment_status == "Paid",
        extract("year", SubscriptionPayment.payment_date) == today.year,
        extract("month", SubscriptionPayment.payment_date) == today.month,
    ).scalar() or 0.0
    total_revenue = db.query(func.sum(SubscriptionPayment.amount)).filter(
        SubscriptionPayment.payment_status == "Paid"
    ).scalar() or 0.0
    active = db.query(func.count(Gym.id)).filter(Gym.gym_status == ACTIVE).scalar() or 0
    blocked = db.query(func.count(Gym.id)).filter(Gym.gym_status.in_([EXPIRED, SUSPENDED, DEACTIVATED])).scalar() or 0
    expired = db.query(func.count(Gym.id)).filter(Gym.gym_status == EXPIRED).scalar() or 0
    cancelled = db.query(func.count(Subscription.id)).filter(Subscription.subscription_status == CANCELLED).scalar() or 0
    churn_base = active + expired + cancelled
    churn_rate = round(((expired + cancelled) / churn_base) * 100, 2) if churn_base else 0
    upcoming = db.query(func.count(Subscription.id)).filter(
        Subscription.subscription_status == ACTIVE,
        Subscription.subscription_expiry >= today,
        Subscription.subscription_expiry <= today + timedelta(days=7),
    ).scalar() or 0
    return {
        "monthly_recurring_revenue": round(float(monthly_revenue), 2),
        "total_revenue": round(float(total_revenue), 2),
        "active_subscriptions": active,
        "blocked_gyms": blocked,
        "expired_gyms": expired,
        "upcoming_renewals": upcoming,
        "churn_rate": churn_rate,
    }
