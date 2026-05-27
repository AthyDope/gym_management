from pydantic import BaseModel, EmailStr
from datetime import date, datetime
from typing import Optional, List

# --- MEMBERS SCHEMAS ---
class MemberBase(BaseModel):
    full_name: str
    phone_number: str
    email: Optional[EmailStr] = None
    gender: Optional[str] = None
    age: Optional[int] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    joining_date: date
    membership_plan: Optional[str] = None
    membership_status: Optional[str] = "Active"
    profile_photo: Optional[str] = None

class MemberCreate(MemberBase):
    duration_months: int 

class MemberUpdate(BaseModel):
    full_name: Optional[str] = None
    phone_number: Optional[str] = None
    email: Optional[EmailStr] = None
    membership_status: Optional[str] = None
    profile_photo: Optional[str] = None

class MemberResponse(MemberBase):
    id: int
    member_id: str
    expiry_date: date
    created_at: datetime
    
    # We add dynamic status to the response
    dynamic_status: Optional[str] = None

    class Config:
        from_attributes = True

# --- PAYMENTS SCHEMAS ---
class PaymentBase(BaseModel):
    amount: float
    payment_method: str
    payment_status: Optional[str] = "Paid"
    package_name: Optional[str] = None
    invoice_number: Optional[str] = None
    payment_date: date
    due_date: Optional[date] = None
    notes: Optional[str] = None

class PaymentCreate(PaymentBase):
    member_id: int

class PaymentResponse(PaymentBase):
    id: int
    payment_id: Optional[str] = None
    member_id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- INVOICE SCHEMAS ---
class InvoiceBase(BaseModel):
    total_amount: float
    invoice_status: Optional[str] = "Generated"

class InvoiceCreate(InvoiceBase):
    member_id: int
    payment_id: int

class InvoiceResponse(InvoiceBase):
    id: int
    invoice_number: str
    member_id: int
    payment_id: int
    generated_date: date

    class Config:
        from_attributes = True

# --- TRANSACTION SCHEMAS ---
class TransactionBase(BaseModel):
    amount: float
    payment_method: str
    transaction_status: Optional[str] = "Completed"

class TransactionCreate(TransactionBase):
    member_id: int

class TransactionResponse(TransactionBase):
    id: int
    transaction_id: str
    member_id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- ATTENDANCE SCHEMAS ---
class AttendanceBase(BaseModel):
    attendance_date: date
    status: Optional[str] = "Present"
    attendance_status: Optional[str] = "Present"
    scan_method: Optional[str] = "Manual"

class AttendanceCreate(AttendanceBase):
    member_id: int

class AttendanceResponse(AttendanceBase):
    id: int
    attendance_id: Optional[str] = None
    member_id: int
    check_in_time: datetime
    created_at: datetime

    class Config:
        from_attributes = True

# --- RENEWAL SCHEMAS ---
class RenewalCreate(BaseModel):
    member_id: int
    duration_months: int
    payment_amount: float
    payment_method: str

class RenewalResponse(BaseModel):
    id: int
    member_id: int
    old_expiry_date: date
    new_expiry_date: date
    renewal_date: date
    duration_months: int
    payment_amount: float
    payment_method: str

    class Config:
        from_attributes = True

# --- DASHBOARD SCHEMAS ---
class DashboardStats(BaseModel):
    totalMembers: int
    activeMembers: int
    expiredMembers: int
    expiringSoon: int
    newSignups: int
    monthlyRevenue: float
    attendanceToday: int
