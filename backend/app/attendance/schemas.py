from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel


class TrialQRResponse(BaseModel):
    trial_member_id: int
    tenant_id: int
    expiry_date: date
    token: str
    qr_payload: dict
    qr_image: str
    qr_enabled: bool


class TrialQRScanPayload(BaseModel):
    token: Optional[str] = None
    qr_payload: Optional[dict] = None


class TrialAttendanceResponse(BaseModel):
    id: int
    tenant_id: int
    trial_member_id: int
    trial_member_name: str
    attendance_date: date
    check_in_time: datetime
    qr_verified: bool


class QRAccessLogResponse(BaseModel):
    id: int
    tenant_id: int
    trial_member_id: Optional[int]
    trial_member_name: Optional[str]
    qr_scan_time: datetime
    scan_status: str
    ip_address: Optional[str]


class TrialAttendanceStats(BaseModel):
    total_trial_visits: int
    today_trial_visits: int
    active_trial_members: int
    expired_trial_members: int
    conversion_candidates: int
    duplicate_prevented_today: int
    daily_trial_attendance: list[dict]
    weekly_trial_visits: list[dict]
    attendance_trends: list[dict]
    most_active_trial_users: list[dict]
