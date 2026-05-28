from datetime import date, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.attendance.utils.qr_tokens import build_qr_payload, create_trial_qr_token, decode_trial_qr_token, render_qr_data_url
from app.models.models import QRAccessLog, TrialAttendance, TrialMember

SCAN_SUCCESS = "Success"
SCAN_EXPIRED = "Expired"
SCAN_INVALID = "Invalid"


def ensure_trial_attendance_tables(db: Session) -> None:
    from app.database.database import Base

    Base.metadata.create_all(bind=db.get_bind())


def _log_scan(db: Session, tenant_id: int, trial_member_id: int | None, scan_status: str, ip_address: str | None) -> None:
    db.add(QRAccessLog(
        tenant_id=tenant_id,
        trial_member_id=trial_member_id,
        qr_scan_time=datetime.utcnow(),
        scan_status=scan_status,
        ip_address=ip_address,
    ))


def get_trial_for_tenant(db: Session, trial_id: int, tenant_id: int) -> TrialMember:
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id, TrialMember.tenant_id == tenant_id).first()
    if not trial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trial member not found")
    return trial


def generate_trial_qr(db: Session, trial_id: int, tenant_id: int) -> dict:
    trial = get_trial_for_tenant(db, trial_id, tenant_id)
    if trial.trial_days <= 1:
        raise HTTPException(status_code=400, detail="QR attendance is disabled for 1 day trials")
    if trial.status != "Active" or trial.expiry_date < date.today():
        trial.status = "Expired"
        db.commit()
        raise HTTPException(status_code=400, detail="Trial Expired")

    token = create_trial_qr_token(trial)
    payload = build_qr_payload(trial, token)
    trial.qr_code = token
    trial.updated_at = datetime.utcnow()
    db.commit()
    return {
        "trial_member_id": trial.id,
        "tenant_id": tenant_id,
        "expiry_date": trial.expiry_date,
        "token": token,
        "qr_payload": payload,
        "qr_image": render_qr_data_url(payload),
        "qr_enabled": True,
    }


def verify_trial_qr(db: Session, token: str, tenant_id: int, ip_address: str | None = None, write_log: bool = True) -> TrialMember:
    try:
        payload = decode_trial_qr_token(token)
    except HTTPException:
        if write_log:
            _log_scan(db, tenant_id, None, SCAN_INVALID, ip_address)
            db.commit()
        raise

    token_tenant_id = int(payload["tenant_id"])
    trial_id = int(payload["trial_member_id"])
    if token_tenant_id != tenant_id:
        if write_log:
            _log_scan(db, tenant_id, trial_id, SCAN_INVALID, ip_address)
            db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="QR does not belong to this tenant")

    trial = get_trial_for_tenant(db, trial_id, tenant_id)
    if trial.trial_days <= 1 or not trial.qr_code:
        if write_log:
            _log_scan(db, tenant_id, trial.id, SCAN_INVALID, ip_address)
            db.commit()
        raise HTTPException(status_code=400, detail="QR attendance is disabled for this trial")
    if trial.status != "Active" or trial.expiry_date < date.today():
        trial.status = "Expired"
        trial.qr_code = None
        trial.updated_at = datetime.utcnow()
        if write_log:
            _log_scan(db, tenant_id, trial.id, SCAN_EXPIRED, ip_address)
        db.commit()
        raise HTTPException(status_code=400, detail="Trial Expired")

    return trial


def mark_trial_attendance_from_qr(db: Session, token: str, tenant_id: int, ip_address: str | None = None) -> TrialAttendance:
    trial = verify_trial_qr(db, token, tenant_id, ip_address, write_log=False)
    today = date.today()
    existing = db.query(TrialAttendance).filter(
        TrialAttendance.tenant_id == tenant_id,
        TrialAttendance.trial_member_id == trial.id,
        TrialAttendance.attendance_date == today,
    ).first()
    if existing:
        _log_scan(db, tenant_id, trial.id, SCAN_INVALID, ip_address)
        db.commit()
        raise HTTPException(status_code=409, detail="Attendance already marked today")

    attendance = TrialAttendance(
        tenant_id=tenant_id,
        trial_member_id=trial.id,
        attendance_date=today,
        check_in_time=datetime.utcnow(),
        qr_verified=True,
    )
    trial.attendance_count = (trial.attendance_count or 0) + 1
    trial.updated_at = datetime.utcnow()
    db.add(attendance)
    _log_scan(db, tenant_id, trial.id, SCAN_SUCCESS, ip_address)
    db.commit()
    db.refresh(attendance)
    return attendance


def attendance_history(db: Session, tenant_id: int, limit: int = 100) -> list[TrialAttendance]:
    return db.query(TrialAttendance).filter(TrialAttendance.tenant_id == tenant_id).order_by(TrialAttendance.check_in_time.desc()).limit(limit).all()


def access_logs(db: Session, tenant_id: int, limit: int = 100) -> list[QRAccessLog]:
    return db.query(QRAccessLog).filter(QRAccessLog.tenant_id == tenant_id).order_by(QRAccessLog.qr_scan_time.desc()).limit(limit).all()


def _series(db: Session, tenant_id: int, days: int) -> list[dict]:
    start = date.today() - timedelta(days=days - 1)
    rows = db.query(TrialAttendance.attendance_date, func.count(TrialAttendance.id)).filter(
        TrialAttendance.tenant_id == tenant_id,
        TrialAttendance.attendance_date >= start,
    ).group_by(TrialAttendance.attendance_date).all()
    counts = {row[0]: int(row[1]) for row in rows}
    return [{"date": (start + timedelta(days=i)).isoformat(), "visits": counts.get(start + timedelta(days=i), 0)} for i in range(days)]


def trial_attendance_stats(db: Session, tenant_id: int) -> dict:
    today = date.today()
    total = db.query(func.count(TrialAttendance.id)).filter(TrialAttendance.tenant_id == tenant_id).scalar() or 0
    today_visits = db.query(func.count(TrialAttendance.id)).filter(TrialAttendance.tenant_id == tenant_id, TrialAttendance.attendance_date == today).scalar() or 0
    active = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.status == "Active").scalar() or 0
    expired = db.query(func.count(TrialMember.id)).filter(TrialMember.tenant_id == tenant_id, TrialMember.status == "Expired").scalar() or 0
    candidates = db.query(func.count(TrialMember.id)).filter(
        TrialMember.tenant_id == tenant_id,
        TrialMember.status == "Active",
        TrialMember.attendance_count >= 2,
    ).scalar() or 0
    duplicate_prevented = db.query(func.count(QRAccessLog.id)).filter(
        QRAccessLog.tenant_id == tenant_id,
        QRAccessLog.scan_status == SCAN_INVALID,
        func.date(QRAccessLog.qr_scan_time) == today,
    ).scalar() or 0
    most_active = db.query(TrialMember.id, TrialMember.name, TrialMember.attendance_count).filter(
        TrialMember.tenant_id == tenant_id
    ).order_by(TrialMember.attendance_count.desc()).limit(5).all()
    return {
        "total_trial_visits": total,
        "today_trial_visits": today_visits,
        "active_trial_members": active,
        "expired_trial_members": expired,
        "conversion_candidates": candidates,
        "duplicate_prevented_today": duplicate_prevented,
        "daily_trial_attendance": _series(db, tenant_id, 7),
        "weekly_trial_visits": _series(db, tenant_id, 28),
        "attendance_trends": _series(db, tenant_id, 14),
        "most_active_trial_users": [
            {"trial_member_id": row.id, "name": row.name, "visits": row.attendance_count, "engagement_score": min((row.attendance_count or 0) * 25, 100)}
            for row in most_active
        ],
    }


def serialize_attendance(row: TrialAttendance) -> dict:
    return {
        "id": row.id,
        "tenant_id": row.tenant_id,
        "trial_member_id": row.trial_member_id,
        "trial_member_name": row.trial_member.name if row.trial_member else "Unknown",
        "attendance_date": row.attendance_date,
        "check_in_time": row.check_in_time,
        "qr_verified": row.qr_verified,
    }


def serialize_log(row: QRAccessLog) -> dict:
    return {
        "id": row.id,
        "tenant_id": row.tenant_id,
        "trial_member_id": row.trial_member_id,
        "trial_member_name": row.trial_member.name if row.trial_member else None,
        "qr_scan_time": row.qr_scan_time,
        "scan_status": row.scan_status,
        "ip_address": row.ip_address,
    }
