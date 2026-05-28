from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field


LEAD_SOURCES = {"Instagram", "Walk-in", "Google Maps", "Referral", "WhatsApp", "Facebook", "Banner", "Other"}
TRIAL_STATUSES = {"Active", "Expired", "Enrolled"}


class TrialMemberCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone_number: str = Field(min_length=7, max_length=20)
    age: Optional[int] = Field(default=None, ge=1, le=100)
    gender: Optional[str] = None
    lead_source: str
    trial_days: int = Field(ge=1, le=7)
    start_date: date


class TrialMemberUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    age: Optional[int] = Field(default=None, ge=1, le=100)
    gender: Optional[str] = None
    lead_source: Optional[str] = None
    trial_days: Optional[int] = Field(default=None, ge=1, le=7)
    start_date: Optional[date] = None
    status: Optional[str] = None


class TrialMemberResponse(BaseModel):
    id: int
    tenant_id: int
    name: str
    phone_number: str
    age: Optional[int]
    gender: Optional[str]
    lead_source: str
    trial_days: int
    start_date: date
    expiry_date: date
    qr_code: Optional[str]
    attendance_count: int
    status: str
    converted_to_member: bool
    created_by: Optional[str]
    created_at: datetime
    updated_at: Optional[datetime]
    days_left: int

    class Config:
        from_attributes = True


class TrialAnalyticsResponse(BaseModel):
    total_trials: int
    active_trials: int
    expiring_today: int
    enrolled_members: int
    expired_trials: int


class TrialConvertPayload(BaseModel):
    membership_plan: str = "Monthly"
    duration_months: int = Field(default=1, ge=1, le=36)
    payment_method: str = "Cash"
    revenue_generated: float = Field(default=0, ge=0)
    email: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None


class TrialConversionPrefillResponse(BaseModel):
    trial_member_id: int
    name: str
    phone_number: str
    age: Optional[int]
    gender: Optional[str]
    lead_source: str
    attendance_count: int
    suggested_plan: str
    suggested_duration_months: int
    status: str


class ConversionLogResponse(BaseModel):
    id: int
    tenant_id: int
    trial_member_id: int
    trial_member_name: str
    member_id: int
    member_code: str
    converted_by: Optional[str]
    conversion_date: date
    membership_plan: str
    revenue_generated: float
    created_at: datetime


class TrialPipelineStage(BaseModel):
    stage: str
    count: int
    trials: list[dict]
