from datetime import date, datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (
    ConversionLog,
    LeadSourceAnalytics,
    ReceptionistPerformance,
    TrialAttendance,
    TrialMember,
)


def apply_trial_filters(query, filters: dict):
    if filters.get("lead_source") and filters["lead_source"] != "All":
        query = query.filter(TrialMember.lead_source == filters["lead_source"])
    if filters.get("conversion_status") and filters["conversion_status"] != "All":
        status = "Enrolled" if filters["conversion_status"] == "Converted" else filters["conversion_status"]
        query = query.filter(TrialMember.status == status)
    if filters.get("receptionist") and filters["receptionist"] != "All":
        query = query.filter(TrialMember.created_by == filters["receptionist"])
    if filters.get("date_from"):
        query = query.filter(TrialMember.created_at >= filters["date_from"])
    if filters.get("date_to"):
        query = query.filter(TrialMember.created_at <= filters["date_to"] + timedelta(days=1))
    if filters.get("trial_duration"):
        query = query.filter(TrialMember.trial_days == filters["trial_duration"])
    if filters.get("attendance_min") is not None:
        query = query.filter(TrialMember.attendance_count >= filters["attendance_min"])
    return query


def filtered_trial_ids(db: Session, tenant_id: int, filters: dict) -> list[int]:
    query = db.query(TrialMember.id).filter(TrialMember.tenant_id == tenant_id)
    ids = [row[0] for row in apply_trial_filters(query, filters).all()]
    if (filters.get("revenue_min") is not None or filters.get("revenue_max") is not None) and ids:
        revenue_query = db.query(ConversionLog.trial_member_id).filter(ConversionLog.tenant_id == tenant_id, ConversionLog.trial_member_id.in_(ids))
        if filters.get("revenue_min") is not None:
            revenue_query = revenue_query.filter(ConversionLog.revenue_generated >= filters["revenue_min"])
        if filters.get("revenue_max") is not None:
            revenue_query = revenue_query.filter(ConversionLog.revenue_generated <= filters["revenue_max"])
        ids = [row[0] for row in revenue_query.all()]
    return ids


def refresh_receptionist_performance(db: Session, tenant_id: int) -> list[ReceptionistPerformance]:
    creators = db.query(TrialMember.created_by).filter(TrialMember.tenant_id == tenant_id).distinct().all()
    converters = db.query(ConversionLog.converted_by).filter(ConversionLog.tenant_id == tenant_id).distinct().all()
    identities = sorted({row[0] for row in creators + converters if row[0]})
    rows = []
    for identity in identities:
        trials = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.created_by == identity).scalar() or 0
        conversions = db.query(func.count(ConversionLog.id)).filter(ConversionLog.tenant_id == tenant_id, ConversionLog.converted_by == identity).scalar() or 0
        revenue = db.query(func.sum(ConversionLog.revenue_generated)).filter(ConversionLog.tenant_id == tenant_id, ConversionLog.converted_by == identity).scalar() or 0
        row = db.query(ReceptionistPerformance).filter(
            ReceptionistPerformance.tenant_id == tenant_id,
            ReceptionistPerformance.receptionist_id == identity,
        ).first()
        if not row:
            row = ReceptionistPerformance(tenant_id=tenant_id, receptionist_id=identity)
            db.add(row)
        row.total_trials_created = trials
        row.total_conversions = conversions
        row.total_revenue_generated = float(revenue)
        row.conversion_rate = round((conversions / trials) * 100, 2) if trials else 0.0
        row.updated_at = datetime.utcnow()
        rows.append(row)
    db.flush()
    return rows


def refresh_lead_source_analytics(db: Session, tenant_id: int) -> list[LeadSourceAnalytics]:
    sources = db.query(TrialMember.lead_source).filter(TrialMember.tenant_id == tenant_id).distinct().all()
    rows = []
    for source_row in sources:
        source = source_row[0]
        trials = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.lead_source == source).scalar() or 0
        conversions = db.query(func.count(ConversionLog.id)).join(TrialMember, TrialMember.id == ConversionLog.trial_member_id).filter(
            ConversionLog.tenant_id == tenant_id,
            TrialMember.lead_source == source,
        ).scalar() or 0
        revenue = db.query(func.sum(ConversionLog.revenue_generated)).join(TrialMember, TrialMember.id == ConversionLog.trial_member_id).filter(
            ConversionLog.tenant_id == tenant_id,
            TrialMember.lead_source == source,
        ).scalar() or 0
        row = db.query(LeadSourceAnalytics).filter(LeadSourceAnalytics.tenant_id == tenant_id, LeadSourceAnalytics.lead_source == source).first()
        if not row:
            row = LeadSourceAnalytics(tenant_id=tenant_id, lead_source=source)
            db.add(row)
        row.total_trials = trials
        row.total_conversions = conversions
        row.conversion_rate = round((conversions / trials) * 100, 2) if trials else 0.0
        row.revenue_generated = float(revenue)
        rows.append(row)
    db.flush()
    return rows


def funnel(db: Session, tenant_id: int, filters: dict) -> list[dict]:
    ids = filtered_trial_ids(db, tenant_id, filters)
    if not ids:
        return [{"stage": stage, "count": 0, "percentage": 0, "drop_off": 0} for stage in ["New Trials", "Active Trials", "Expiring Soon", "Converted", "Expired"]]
    today = date.today()
    base = len(ids)
    counts = {
        "New Trials": db.query(func.count(TrialMember.id)).filter(TrialMember.id.in_(ids)).scalar() or 0,
        "Active Trials": db.query(func.count(TrialMember.id)).filter(TrialMember.id.in_(ids), TrialMember.status == "Active").scalar() or 0,
        "Expiring Soon": db.query(func.count(TrialMember.id)).filter(TrialMember.id.in_(ids), TrialMember.status == "Active", TrialMember.expiry_date <= today + timedelta(days=2)).scalar() or 0,
        "Converted": db.query(func.count(TrialMember.id)).filter(TrialMember.id.in_(ids), TrialMember.status == "Enrolled").scalar() or 0,
        "Expired": db.query(func.count(TrialMember.id)).filter(TrialMember.id.in_(ids), TrialMember.status == "Expired").scalar() or 0,
    }
    return [
        {"stage": stage, "count": count, "percentage": round((count / base) * 100, 2), "drop_off": round(100 - ((count / base) * 100), 2)}
        for stage, count in counts.items()
    ]


def day_series(db: Session, tenant_id: int, ids: list[int], days: int = 30) -> list[dict]:
    start = date.today() - timedelta(days=days - 1)
    conversion_query = db.query(ConversionLog.conversion_date, func.count(ConversionLog.id), func.sum(ConversionLog.revenue_generated)).filter(
        ConversionLog.tenant_id == tenant_id,
        ConversionLog.conversion_date >= start,
    )
    attendance_query = db.query(TrialAttendance.attendance_date, func.count(TrialAttendance.id)).filter(
        TrialAttendance.tenant_id == tenant_id,
        TrialAttendance.attendance_date >= start,
    )
    if ids:
        conversion_query = conversion_query.filter(ConversionLog.trial_member_id.in_(ids))
        attendance_query = attendance_query.filter(TrialAttendance.trial_member_id.in_(ids))
    conversions = {row[0]: {"conversions": int(row[1]), "revenue": float(row[2] or 0)} for row in conversion_query.group_by(ConversionLog.conversion_date).all()}
    attendance = {row[0]: int(row[1]) for row in attendance_query.group_by(TrialAttendance.attendance_date).all()}
    return [
        {
            "date": (start + timedelta(days=i)).isoformat(),
            "conversions": conversions.get(start + timedelta(days=i), {}).get("conversions", 0),
            "revenue": conversions.get(start + timedelta(days=i), {}).get("revenue", 0.0),
            "trial_visits": attendance.get(start + timedelta(days=i), 0),
        }
        for i in range(days)
    ]


def intelligence_dashboard(db: Session, tenant_id: int, filters: dict, current_email: str | None = None, limited_to_self: bool = False) -> dict:
    if limited_to_self:
        filters = {**filters, "receptionist": current_email}
    ids = filtered_trial_ids(db, tenant_id, filters)
    trial_filter = TrialMember.id.in_(ids) if ids else False
    conversion_filter = ConversionLog.trial_member_id.in_(ids) if ids else False
    total_trials = len(ids)
    conversions = db.query(func.count(ConversionLog.id)).filter(ConversionLog.tenant_id == tenant_id, conversion_filter).scalar() if ids else 0
    revenue = db.query(func.sum(ConversionLog.revenue_generated)).filter(ConversionLog.tenant_id == tenant_id, conversion_filter).scalar() if ids else 0
    visits = db.query(func.count(TrialAttendance.id)).filter(TrialAttendance.tenant_id == tenant_id, TrialAttendance.trial_member_id.in_(ids)).scalar() if ids else 0
    peak = db.query(TrialAttendance.attendance_date, func.count(TrialAttendance.id).label("visits")).filter(
        TrialAttendance.tenant_id == tenant_id,
        TrialAttendance.trial_member_id.in_(ids) if ids else False,
    ).group_by(TrialAttendance.attendance_date).order_by(func.count(TrialAttendance.id).desc()).first()
    refresh_receptionist_performance(db, tenant_id)
    refresh_lead_source_analytics(db, tenant_id)
    db.commit()
    lead_sources = db.query(LeadSourceAnalytics).filter(LeadSourceAnalytics.tenant_id == tenant_id).order_by(LeadSourceAnalytics.conversion_rate.desc()).all()
    receptionists = db.query(ReceptionistPerformance).filter(ReceptionistPerformance.tenant_id == tenant_id).order_by(ReceptionistPerformance.total_revenue_generated.desc()).all()
    if limited_to_self:
        receptionists = [row for row in receptionists if row.receptionist_id == current_email]
    return {
        "total_trials": total_trials,
        "total_conversions": int(conversions or 0),
        "conversion_rate": round(((conversions or 0) / total_trials) * 100, 2) if total_trials else 0,
        "total_revenue": float(revenue or 0),
        "trial_retention_rate": round((visits / total_trials), 2) if total_trials else 0,
        "peak_trial_day": peak[0].isoformat() if peak else "N/A",
        "peak_trial_visits": int(peak[1]) if peak else 0,
        "funnel": funnel(db, tenant_id, filters),
        "trend": day_series(db, tenant_id, ids),
        "lead_sources": [
            {"lead_source": row.lead_source, "total_trials": row.total_trials, "total_conversions": row.total_conversions, "conversion_rate": row.conversion_rate, "revenue_generated": row.revenue_generated}
            for row in lead_sources
        ],
        "receptionists": [
            {"receptionist": row.receptionist_id, "trials": row.total_trials_created, "conversions": row.total_conversions, "revenue": row.total_revenue_generated, "conversion_rate": row.conversion_rate}
            for row in receptionists
        ],
    }
