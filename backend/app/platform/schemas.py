from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


class SuperAdminLogin(BaseModel):
    email: EmailStr
    password: str


class TenantLogin(BaseModel):
    email: EmailStr
    password: str
    subdomain: str


class RefreshRequest(BaseModel):
    refresh_token: str


class PasswordResetRequest(BaseModel):
    email: EmailStr
    subdomain: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    role: str
    name: str
    email: EmailStr
    gym_id: Optional[int] = None
    subdomain: Optional[str] = None


class GymCreate(BaseModel):
    gym_name: str
    owner_name: str
    owner_email: EmailStr
    owner_password: str
    owner_phone: Optional[str] = None
    monthly_price: float
    payment_method: str
    subscription_start: date
    subscription_expiry: date
    logo: Optional[str] = None


class GymSummary(BaseModel):
    id: int
    gym_name: str
    subdomain: str
    db_name: str
    logo: Optional[str]
    gym_status: str
    owner_name: Optional[str]
    owner_email: Optional[EmailStr]
    monthly_price: Optional[float]
    subscription_expiry: Optional[date]
    subscription_status: Optional[str]
    revenue_generated: float
    created_at: datetime


class GymStatusUpdate(BaseModel):
    gym_status: str


class SubscriptionRenewal(BaseModel):
    monthly_price: float
    payment_method: str
    subscription_start: date
    subscription_expiry: date


class ReceptionistCreate(BaseModel):
    receptionist_name: str
    email: EmailStr
    password: str
    phone_number: Optional[str] = None
    permissions: Optional[str] = "members:write,attendance:write,payments:write"


class ReceptionistStatusUpdate(BaseModel):
    account_status: str


class ReceptionistPasswordReset(BaseModel):
    new_password: str


class PlatformStats(BaseModel):
    total_gyms: int
    active_gyms: int
    expired_gyms: int
    monthly_platform_revenue: float
    total_platform_members: int
