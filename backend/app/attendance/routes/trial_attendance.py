from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.attendance.schemas import TrialQRScanPayload
from app.attendance.services import (
    access_logs,
    attendance_history,
    ensure_trial_attendance_tables,
    generate_trial_qr,
    mark_trial_attendance_from_qr,
    serialize_attendance,
    serialize_log,
    trial_attendance_stats,
    verify_trial_qr,
)
from app.auth.security import AuthContext, require_roles
from app.database.database import get_db

router = APIRouter(prefix="/api/attendance/trials", tags=["trial-attendance"])


def get_attendance_db(db: Session = Depends(get_db)) -> Session:
    ensure_trial_attendance_tables(db)
    return db


def client_ip(request: Request) -> str | None:
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",", 1)[0].strip()
    return request.client.host if request.client else None


def extract_token(payload: TrialQRScanPayload) -> str:
    if payload.token:
        return payload.token
    if payload.qr_payload and payload.qr_payload.get("token"):
        return payload.qr_payload["token"]
    return ""


@router.post("/{trial_id}/qr")
def generate_qr(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    return generate_trial_qr(db, trial_id, current_user.gym_id)


@router.post("/verify")
def verify_qr(
    payload: TrialQRScanPayload,
    request: Request,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    trial = verify_trial_qr(db, extract_token(payload), current_user.gym_id, client_ip(request), write_log=False)
    return {"valid": True, "message": "QR verified", "trial_member_id": trial.id, "name": trial.name, "expiry_date": trial.expiry_date}


@router.post("/scan")
def scan_qr(
    payload: TrialQRScanPayload,
    request: Request,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    row = mark_trial_attendance_from_qr(db, extract_token(payload), current_user.gym_id, client_ip(request))
    return {"message": "Attendance marked", "attendance": serialize_attendance(row)}


@router.post("/mark-attendance")
def mark_attendance(
    payload: TrialQRScanPayload,
    request: Request,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    row = mark_trial_attendance_from_qr(db, extract_token(payload), current_user.gym_id, client_ip(request))
    return serialize_attendance(row)


@router.get("/history")
def history(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    return [serialize_attendance(row) for row in attendance_history(db, current_user.gym_id, limit)]


@router.get("/logs")
def logs(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_attendance_db),
):
    return [serialize_log(row) for row in access_logs(db, current_user.gym_id, limit)]


@router.get("/stats")
def stats(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_attendance_db),
):
    return trial_attendance_stats(db, current_user.gym_id)
