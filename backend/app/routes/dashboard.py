from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from datetime import date, timedelta, datetime
from app.database.database import get_db
from app.models.models import Member, Payment, Renewal
from app.schemas.schemas import DashboardStats
from typing import List
from pydantic import BaseModel

router = APIRouter(prefix="", tags=["dashboard"])


# ─── Response Schemas (inline for simplicity) ───────────────────────────────

class MonthlyRevenue(BaseModel):
    month: str
    revenue: float

class PlanBreakdown(BaseModel):
    plan: str
    count: int

class RecentMember(BaseModel):
    id: int
    member_id: str
    full_name: str
    membership_plan: str
    joining_date: date
    dynamic_status: str

    class Config:
        from_attributes = True


# ─── Helper ─────────────────────────────────────────────────────────────────

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

def get_dynamic_status(expiry_date: date) -> str:
    today = date.today()
    if expiry_date < today:
        return "Expired"
    elif expiry_date <= today + timedelta(days=7):
        return "Expiring Soon"
    return "Active"


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    today = date.today()
    next_week = today + timedelta(days=7)
    first_day_of_month = today.replace(day=1)

    total_members = db.query(func.count(Member.id)).scalar() or 0
    active_members = db.query(func.count(Member.id)).filter(Member.expiry_date >= today).scalar() or 0
    expired_members = db.query(func.count(Member.id)).filter(Member.expiry_date < today).scalar() or 0
    expiring_soon = db.query(func.count(Member.id)).filter(
        Member.expiry_date >= today, Member.expiry_date <= next_week
    ).scalar() or 0
    new_signups = db.query(func.count(Member.id)).filter(Member.joining_date >= first_day_of_month).scalar() or 0
    monthly_revenue = db.query(func.sum(Payment.amount)).filter(
        Payment.payment_date >= first_day_of_month
    ).scalar() or 0.0

    # Also count renewal payments in monthly revenue
    renewal_revenue = db.query(func.sum(Renewal.payment_amount)).filter(
        Renewal.renewal_date >= first_day_of_month
    ).scalar() or 0.0

    return {
        "totalMembers": total_members,
        "activeMembers": active_members,
        "expiredMembers": expired_members,
        "expiringSoon": expiring_soon,
        "newSignups": new_signups,
        "monthlyRevenue": float(monthly_revenue) + float(renewal_revenue),
        "attendanceToday": 0,
    }


@router.get("/revenue-chart")
def get_revenue_chart(db: Session = Depends(get_db)):
    """Returns monthly revenue for the last 6 months."""
    today = date.today()
    result = []

    for i in range(5, -1, -1):  # 5 months ago → current month
        # Calculate the target month
        month_offset = today.month - i
        year = today.year
        if month_offset <= 0:
            month_offset += 12
            year -= 1

        # Sum payments for that month/year
        payment_rev = db.query(func.sum(Payment.amount)).filter(
            extract("month", Payment.payment_date) == month_offset,
            extract("year", Payment.payment_date) == year
        ).scalar() or 0.0

        renewal_rev = db.query(func.sum(Renewal.payment_amount)).filter(
            extract("month", Renewal.renewal_date) == month_offset,
            extract("year", Renewal.renewal_date) == year
        ).scalar() or 0.0

        result.append({
            "month": MONTH_NAMES[month_offset - 1],
            "revenue": round(float(payment_rev) + float(renewal_rev), 2)
        })

    return result


@router.get("/plan-breakdown")
def get_plan_breakdown(db: Session = Depends(get_db)):
    """Returns count of members per membership plan."""
    rows = db.query(Member.membership_plan, func.count(Member.id)).group_by(Member.membership_plan).all()
    return [{"plan": row[0] or "Unknown", "count": row[1]} for row in rows]


@router.get("/recent-members")
def get_recent_members(db: Session = Depends(get_db)):
    """Returns 5 most recently joined members."""
    members = db.query(Member).order_by(Member.joining_date.desc()).limit(5).all()
    result = []
    for m in members:
        result.append({
            "id": m.id,
            "member_id": m.member_id,
            "full_name": m.full_name,
            "membership_plan": m.membership_plan or "N/A",
            "joining_date": str(m.joining_date),
            "dynamic_status": get_dynamic_status(m.expiry_date),
        })
    return result


@router.get("/expiring-members")
def get_expiring_members(db: Session = Depends(get_db)):
    """Returns members expiring in the next 7 days."""
    today = date.today()
    next_week = today + timedelta(days=7)
    members = db.query(Member).filter(
        Member.expiry_date >= today,
        Member.expiry_date <= next_week
    ).order_by(Member.expiry_date.asc()).limit(5).all()

    result = []
    for m in members:
        days_left = (m.expiry_date - today).days
        result.append({
            "id": m.id,
            "member_id": m.member_id,
            "full_name": m.full_name,
            "expiry_date": str(m.expiry_date),
            "days_left": days_left,
        })
    return result
