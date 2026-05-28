from datetime import date, timedelta

from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from app.crm.conversion.service import refresh_conversion_snapshot
from app.models.models import ConversionLog, TrialMember


def conversion_trend(db: Session, tenant_id: int, days: int = 30) -> list[dict]:
    start = date.today() - timedelta(days=days - 1)
    rows = db.query(ConversionLog.conversion_date, func.count(ConversionLog.id), func.sum(ConversionLog.revenue_generated)).filter(
        ConversionLog.tenant_id == tenant_id,
        ConversionLog.conversion_date >= start,
    ).group_by(ConversionLog.conversion_date).all()
    lookup = {row[0]: {"conversions": int(row[1]), "revenue": float(row[2] or 0)} for row in rows}
    return [
        {"date": (start + timedelta(days=i)).isoformat(), **lookup.get(start + timedelta(days=i), {"conversions": 0, "revenue": 0.0})}
        for i in range(days)
    ]


def source_performance(db: Session, tenant_id: int) -> list[dict]:
    trial_rows = db.query(TrialMember.lead_source, func.count(TrialMember.id)).filter(
        TrialMember.tenant_id == tenant_id
    ).group_by(TrialMember.lead_source).all()
    conversion_rows = db.query(TrialMember.lead_source, func.count(ConversionLog.id), func.sum(ConversionLog.revenue_generated)).join(
        ConversionLog, ConversionLog.trial_member_id == TrialMember.id
    ).filter(ConversionLog.tenant_id == tenant_id).group_by(TrialMember.lead_source).all()
    trials = {source: int(count) for source, count in trial_rows}
    conversions = {source: {"converted": int(count), "revenue": float(revenue or 0)} for source, count, revenue in conversion_rows}
    sources = sorted(set(trials) | set(conversions))
    return [
        {
            "source": source,
            "trials": trials.get(source, 0),
            "converted": conversions.get(source, {}).get("converted", 0),
            "conversion_rate": round((conversions.get(source, {}).get("converted", 0) / trials.get(source, 1)) * 100, 2) if trials.get(source, 0) else 0,
            "revenue": conversions.get(source, {}).get("revenue", 0.0),
        }
        for source in sources
    ]


def monthly_conversion_graph(db: Session, tenant_id: int) -> list[dict]:
    today = date.today()
    months = []
    for offset in range(5, -1, -1):
        month = today.month - offset
        year = today.year
        while month <= 0:
            month += 12
            year -= 1
        months.append((year, month))

    rows = db.query(
        extract("year", ConversionLog.conversion_date),
        extract("month", ConversionLog.conversion_date),
        func.count(ConversionLog.id),
        func.sum(ConversionLog.revenue_generated),
    ).filter(ConversionLog.tenant_id == tenant_id).group_by(
        extract("year", ConversionLog.conversion_date),
        extract("month", ConversionLog.conversion_date),
    ).all()
    lookup = {(int(year), int(month)): {"conversions": int(count), "revenue": float(revenue or 0)} for year, month, count, revenue in rows}
    return [
        {"month": f"{year}-{month:02d}", **lookup.get((year, month), {"conversions": 0, "revenue": 0.0})}
        for year, month in months
    ]


def receptionist_leaderboard(db: Session, tenant_id: int) -> list[dict]:
    rows = db.query(
        ConversionLog.converted_by,
        func.count(ConversionLog.id),
        func.sum(ConversionLog.revenue_generated),
    ).filter(ConversionLog.tenant_id == tenant_id).group_by(ConversionLog.converted_by).order_by(func.count(ConversionLog.id).desc()).all()
    return [
        {"receptionist": name or "Unknown", "conversions": int(count), "revenue": float(revenue or 0)}
        for name, count, revenue in rows
    ]


def conversion_dashboard(db: Session, tenant_id: int) -> dict:
    snapshot = refresh_conversion_snapshot(db, tenant_id)
    total_revenue = db.query(func.sum(ConversionLog.revenue_generated)).filter(ConversionLog.tenant_id == tenant_id).scalar() or 0
    today = date.today()
    monthly_revenue = db.query(func.sum(ConversionLog.revenue_generated)).filter(
        ConversionLog.tenant_id == tenant_id,
        extract("year", ConversionLog.conversion_date) == today.year,
        extract("month", ConversionLog.conversion_date) == today.month,
    ).scalar() or 0
    expired = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.status == "Expired").scalar() or 0
    active = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.status == "Active").scalar() or 0
    return {
        "total_trials": snapshot.total_trials,
        "total_converted": snapshot.total_converted,
        "conversion_rate": snapshot.conversion_rate,
        "best_lead_source": snapshot.best_lead_source or "N/A",
        "monthly_conversion_growth": snapshot.monthly_conversion_growth,
        "revenue_from_trials": float(total_revenue),
        "monthly_trial_revenue": float(monthly_revenue),
        "active_trials": active,
        "expired_trials": expired,
        "conversion_trends": conversion_trend(db, tenant_id),
        "lead_source_performance": source_performance(db, tenant_id),
        "trial_vs_enrolled_ratio": [
            {"name": "Trials", "value": snapshot.total_trials},
            {"name": "Enrolled", "value": snapshot.total_converted},
            {"name": "Expired", "value": expired},
        ],
        "monthly_conversion_graph": monthly_conversion_graph(db, tenant_id),
        "receptionist_leaderboard": receptionist_leaderboard(db, tenant_id),
    }
