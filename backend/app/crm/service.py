from datetime import date, datetime, timedelta
import re

from dateutil.relativedelta import relativedelta
from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.crm.schemas import LEAD_SOURCES, TRIAL_STATUSES, TrialConvertPayload, TrialMemberCreate, TrialMemberUpdate
from app.models.models import Member, TrialMember


def generate_member_id(db: Session) -> str:
    last_member = db.query(Member).order_by(Member.id.desc()).first()
    if not last_member:
        return "MEM1001"
    try:
        num = int(last_member.member_id.replace("MEM", ""))
        return f"MEM{num + 1}"
    except Exception:
        return "MEM1001"


def normalize_phone(phone: str) -> str:
    return re.sub(r"\D+", "", phone or "")


def validate_lead_source(source: str) -> None:
    if source not in LEAD_SOURCES:
        raise HTTPException(status_code=400, detail="Invalid lead source")


def validate_status(value: str) -> None:
    if value not in TRIAL_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid trial status")


def refresh_trial_status(trial: TrialMember) -> TrialMember:
    if trial.status == "Active" and trial.expiry_date < date.today():
        trial.status = "Expired"
    return trial


def trial_days_left(trial: TrialMember) -> int:
    return max((trial.expiry_date - date.today()).days, 0)


def serialize_trial(trial: TrialMember) -> dict:
    refresh_trial_status(trial)
    return {
        "id": trial.id,
        "tenant_id": trial.tenant_id,
        "name": trial.name,
        "phone_number": trial.phone_number,
        "age": trial.age,
        "gender": trial.gender,
        "lead_source": trial.lead_source,
        "trial_days": trial.trial_days,
        "start_date": trial.start_date,
        "expiry_date": trial.expiry_date,
        "qr_code": trial.qr_code,
        "attendance_count": trial.attendance_count,
        "status": trial.status,
        "converted_to_member": trial.converted_to_member,
        "created_by": trial.created_by,
        "created_at": trial.created_at,
        "updated_at": trial.updated_at,
        "days_left": trial_days_left(trial),
    }


def create_trial_member(db: Session, payload: TrialMemberCreate, tenant_id: int, created_by: str) -> TrialMember:
    validate_lead_source(payload.lead_source)
    phone = normalize_phone(payload.phone_number)
    if db.query(TrialMember).filter(TrialMember.phone_number == phone).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This number has already used a free trial.")

    expiry = payload.start_date + timedelta(days=payload.trial_days)
    trial = TrialMember(
        tenant_id=tenant_id,
        name=payload.name.strip(),
        phone_number=phone,
        age=payload.age,
        gender=payload.gender,
        lead_source=payload.lead_source,
        trial_days=payload.trial_days,
        start_date=payload.start_date,
        expiry_date=expiry,
        qr_code=None,
        attendance_count=0,
        status="Active",
        converted_to_member=False,
        created_by=created_by,
        created_at=datetime.utcnow(),
    )
    db.add(trial)
    db.flush()
    if payload.trial_days > 1:
        trial.qr_code = f"TRIAL-{tenant_id}-{trial.id}"
    db.commit()
    db.refresh(trial)
    return trial


def update_trial_member(db: Session, trial: TrialMember, payload: TrialMemberUpdate) -> TrialMember:
    data = payload.model_dump(exclude_unset=True)
    if "lead_source" in data and data["lead_source"] is not None:
        validate_lead_source(data["lead_source"])
    if "status" in data and data["status"] is not None:
        validate_status(data["status"])

    for key in ["name", "age", "gender", "lead_source", "status"]:
        if key in data and data[key] is not None:
            setattr(trial, key, data[key].strip() if isinstance(data[key], str) else data[key])

    if "trial_days" in data and data["trial_days"] is not None:
        trial.trial_days = data["trial_days"]
    if "start_date" in data and data["start_date"] is not None:
        trial.start_date = data["start_date"]
    if "trial_days" in data or "start_date" in data:
        trial.expiry_date = trial.start_date + timedelta(days=trial.trial_days)
        trial.qr_code = f"TRIAL-{trial.tenant_id}-{trial.id}" if trial.trial_days > 1 else None
        if trial.status == "Expired" and trial.expiry_date >= date.today():
            trial.status = "Active"

    trial.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(trial)
    return trial


def trial_query(db: Session, search: str = "", status_filter: str = "All", lead_source: str = "All", expiry_filter: str = "All"):
    today = date.today()
    query = db.query(TrialMember)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(or_(TrialMember.name.ilike(term), TrialMember.phone_number.ilike(term)))
    if status_filter != "All":
        query = query.filter(TrialMember.status == status_filter)
    if lead_source != "All":
        query = query.filter(TrialMember.lead_source == lead_source)
    if expiry_filter == "Today":
        query = query.filter(TrialMember.expiry_date == today)
    elif expiry_filter == "Expired":
        query = query.filter(TrialMember.expiry_date < today)
    elif expiry_filter == "Next 7 Days":
        query = query.filter(TrialMember.expiry_date >= today, TrialMember.expiry_date <= today + timedelta(days=7))
    return query


def expire_due_trials(db: Session) -> int:
    rows = db.query(TrialMember).filter(TrialMember.status == "Active", TrialMember.expiry_date < date.today()).all()
    for row in rows:
        row.status = "Expired"
        row.updated_at = datetime.utcnow()
    db.commit()
    return len(rows)


def convert_trial_to_member(db: Session, trial: TrialMember, payload: TrialConvertPayload, tenant_id: int, converted_by: str) -> dict:
    from app.crm.conversion.service import convert_trial_to_paid_member

    return convert_trial_to_paid_member(db, trial, payload, tenant_id, converted_by)


def analytics(db: Session) -> dict:
    expire_due_trials(db)
    today = date.today()
    return {
        "total_trials": db.query(func.count(TrialMember.id)).scalar() or 0,
        "active_trials": db.query(func.count(TrialMember.id)).filter(TrialMember.status == "Active").scalar() or 0,
        "expiring_today": db.query(func.count(TrialMember.id)).filter(TrialMember.status == "Active", TrialMember.expiry_date == today).scalar() or 0,
        "enrolled_members": db.query(func.count(TrialMember.id)).filter(TrialMember.status == "Enrolled").scalar() or 0,
        "expired_trials": db.query(func.count(TrialMember.id)).filter(TrialMember.status == "Expired").scalar() or 0,
    }


def source_chart(db: Session) -> list[dict]:
    rows = db.query(TrialMember.lead_source, func.count(TrialMember.id)).group_by(TrialMember.lead_source).all()
    return [{"source": source, "count": int(count)} for source, count in rows]
