from datetime import date, datetime, timedelta
import uuid

from dateutil.relativedelta import relativedelta
from fastapi import HTTPException
from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from app.crm.schemas import TrialConvertPayload
from app.crm.service import generate_member_id
from app.models.models import ConversionLog, Invoice, LeadConversionAnalytics, Member, Payment, Transaction, TrialMember


def clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def conversion_prefill(trial: TrialMember) -> dict:
    return {
        "trial_member_id": trial.id,
        "name": trial.name,
        "phone_number": trial.phone_number,
        "age": trial.age,
        "gender": trial.gender,
        "lead_source": trial.lead_source,
        "attendance_count": trial.attendance_count,
        "suggested_plan": "Monthly",
        "suggested_duration_months": 1,
        "status": trial.status,
    }


def validate_conversion(db: Session, trial: TrialMember, tenant_id: int) -> None:
    if trial.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Trial does not belong to this tenant")
    if trial.converted_to_member or trial.status == "Enrolled":
        raise HTTPException(status_code=400, detail="Trial member is already enrolled")
    existing_log = db.query(ConversionLog).filter(
        ConversionLog.tenant_id == tenant_id,
        ConversionLog.trial_member_id == trial.id,
    ).first()
    if existing_log:
        raise HTTPException(status_code=400, detail="Trial member is already enrolled")
    active_member = db.query(Member).filter(
        Member.phone_number == trial.phone_number,
        Member.membership_status == "Active",
        Member.expiry_date >= date.today(),
    ).first()
    if active_member:
        raise HTTPException(status_code=409, detail="This phone number already has an active membership")


def create_payment_records(db: Session, member: Member, payload: TrialConvertPayload) -> Payment | None:
    if payload.revenue_generated <= 0:
        return None

    payment_id = f"PAY-{uuid.uuid4().hex[:8].upper()}"
    invoice_number = f"INV-{uuid.uuid4().hex[:8].upper()}"
    payment = Payment(
        payment_id=payment_id,
        member_id=member.id,
        amount=payload.revenue_generated,
        payment_method=payload.payment_method,
        payment_status="Paid",
        package_name=payload.membership_plan,
        invoice_number=invoice_number,
        payment_date=date.today(),
        due_date=None,
        notes="Trial conversion enrollment payment",
    )
    db.add(payment)
    db.flush()

    db.add(Invoice(
        invoice_number=invoice_number,
        member_id=member.id,
        payment_id=payment.id,
        total_amount=payment.amount,
        invoice_status="Generated",
    ))
    db.add(Transaction(
        transaction_id=f"TXN-{uuid.uuid4().hex[:12].upper()}",
        member_id=member.id,
        amount=payment.amount,
        payment_method=payment.payment_method,
        transaction_status="Completed",
    ))
    return payment


def convert_trial_to_paid_member(db: Session, trial: TrialMember, payload: TrialConvertPayload, tenant_id: int, converted_by: str) -> dict:
    validate_conversion(db, trial, tenant_id)

    member = Member(
        member_id=generate_member_id(db),
        full_name=trial.name,
        phone_number=trial.phone_number,
        email=clean_optional(payload.email),
        gender=trial.gender,
        age=trial.age,
        address=clean_optional(payload.address),
        emergency_contact=clean_optional(payload.emergency_contact),
        joining_date=date.today(),
        expiry_date=date.today() + relativedelta(months=payload.duration_months),
        membership_plan=payload.membership_plan,
        membership_status="Active",
    )
    db.add(member)
    db.flush()

    payment = create_payment_records(db, member, payload)

    trial.status = "Enrolled"
    trial.converted_to_member = True
    trial.qr_code = None
    trial.updated_at = datetime.utcnow()

    log = ConversionLog(
        tenant_id=tenant_id,
        trial_member_id=trial.id,
        member_id=member.id,
        converted_by=converted_by,
        conversion_date=date.today(),
        membership_plan=payload.membership_plan,
        revenue_generated=payload.revenue_generated,
    )
    db.add(log)
    db.flush()
    refresh_conversion_snapshot(db, tenant_id)
    db.commit()
    db.refresh(member)
    db.refresh(log)

    return {
        "message": "Trial converted to paid member",
        "member_id": member.id,
        "member_code": member.member_id,
        "payment_id": payment.id if payment else None,
        "conversion_log_id": log.id,
        "revenue_generated": payload.revenue_generated,
    }


def best_lead_source(db: Session, tenant_id: int) -> str | None:
    rows = db.query(TrialMember.lead_source, func.count(ConversionLog.id).label("converted")).join(
        ConversionLog, ConversionLog.trial_member_id == TrialMember.id
    ).filter(ConversionLog.tenant_id == tenant_id).group_by(TrialMember.lead_source).order_by(func.count(ConversionLog.id).desc()).all()
    return rows[0][0] if rows else None


def monthly_growth(db: Session, tenant_id: int) -> float:
    today = date.today()
    this_month = db.query(func.count(ConversionLog.id)).filter(
        ConversionLog.tenant_id == tenant_id,
        extract("year", ConversionLog.conversion_date) == today.year,
        extract("month", ConversionLog.conversion_date) == today.month,
    ).scalar() or 0
    previous_month_day = (today.replace(day=1) - timedelta(days=1))
    last_month = db.query(func.count(ConversionLog.id)).filter(
        ConversionLog.tenant_id == tenant_id,
        extract("year", ConversionLog.conversion_date) == previous_month_day.year,
        extract("month", ConversionLog.conversion_date) == previous_month_day.month,
    ).scalar() or 0
    if last_month == 0:
        return 100.0 if this_month > 0 else 0.0
    return round(((this_month - last_month) / last_month) * 100, 2)


def refresh_conversion_snapshot(db: Session, tenant_id: int) -> LeadConversionAnalytics:
    total_trials = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id).scalar() or 0
    total_converted = db.query(func.count(ConversionLog.id)).filter(ConversionLog.tenant_id == tenant_id).scalar() or 0
    rate = round((total_converted / total_trials) * 100, 2) if total_trials else 0.0
    row = db.query(LeadConversionAnalytics).filter(LeadConversionAnalytics.tenant_id == tenant_id).first()
    if not row:
        row = LeadConversionAnalytics(tenant_id=tenant_id)
        db.add(row)
    row.total_trials = total_trials
    row.total_converted = total_converted
    row.conversion_rate = rate
    row.best_lead_source = best_lead_source(db, tenant_id)
    row.monthly_conversion_growth = monthly_growth(db, tenant_id)
    row.updated_at = datetime.utcnow()
    db.flush()
    return row


def serialize_conversion_log(row: ConversionLog) -> dict:
    return {
        "id": row.id,
        "tenant_id": row.tenant_id,
        "trial_member_id": row.trial_member_id,
        "trial_member_name": row.trial_member.name if row.trial_member else "Unknown",
        "member_id": row.member_id,
        "member_code": row.member.member_id if row.member else "",
        "converted_by": row.converted_by,
        "conversion_date": row.conversion_date,
        "membership_plan": row.membership_plan,
        "revenue_generated": row.revenue_generated,
        "created_at": row.created_at,
    }
