from sqlalchemy import Boolean, Column, Integer, String, Date, DateTime, ForeignKey, Float, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.database import Base

class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(String(50), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    phone_number = Column(String(20), nullable=False)
    email = Column(String(100), unique=True, index=True)
    gender = Column(String(10))
    age = Column(Integer)
    address = Column(Text)
    emergency_contact = Column(String(20))
    joining_date = Column(Date, nullable=False)
    expiry_date = Column(Date, nullable=False)
    membership_plan = Column(String(50))
    membership_status = Column(String(20), default="Active")
    profile_photo = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    payments = relationship("Payment", back_populates="member", cascade="all, delete-orphan")
    attendance_records = relationship("Attendance", back_populates="member", cascade="all, delete-orphan")
    renewals = relationship("Renewal", back_populates="member", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="member", cascade="all, delete-orphan")
    transactions = relationship("Transaction", back_populates="member", cascade="all, delete-orphan")

class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(String(50), unique=True, index=True, nullable=True) # e.g. PAY-123
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(50))
    payment_status = Column(String(20), default="Paid")
    package_name = Column(String(100), nullable=True)
    invoice_number = Column(String(100), unique=True, index=True) # Retaining for backward compatibility
    payment_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    member = relationship("Member", back_populates="payments")
    invoice = relationship("Invoice", back_populates="payment", uselist=False, cascade="all, delete-orphan")

class Invoice(Base):
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(100), unique=True, index=True, nullable=False)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    payment_id = Column(Integer, ForeignKey("payments.id"), nullable=False)
    generated_date = Column(Date, default=datetime.utcnow().date)
    total_amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    invoice_status = Column(String(20), default="Generated")
    
    member = relationship("Member", back_populates="invoices")
    payment = relationship("Payment", back_populates="invoice")

class Transaction(Base):
    __tablename__ = "transactions"
    
    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(100), unique=True, index=True, nullable=False)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(50))
    transaction_status = Column(String(20), default="Completed")
    created_at = Column(DateTime, default=datetime.utcnow)
    
    member = relationship("Member", back_populates="transactions")

class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    attendance_id = Column(String(50), unique=True, index=True, nullable=True) # e.g. ATN-123
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    attendance_date = Column(Date, nullable=False)
    check_in_time = Column(DateTime, default=datetime.now)
    status = Column(String(20), default="Present") # Keeping backward compatibility, but using attendance_status too
    attendance_status = Column(String(20), default="Present")
    scan_method = Column(String(20), default="Manual")
    created_at = Column(DateTime, default=datetime.now)

    member = relationship("Member", back_populates="attendance_records")

class Renewal(Base):
    __tablename__ = "renewals"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    old_expiry_date = Column(Date, nullable=False)
    new_expiry_date = Column(Date, nullable=False)
    renewal_date = Column(Date, default=datetime.utcnow().date)
    duration_months = Column(Integer, nullable=False)
    payment_amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(50))
    
    member = relationship("Member", back_populates="renewals")


class TrialMember(Base):
    __tablename__ = "trial_members"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    name = Column(String(120), nullable=False, index=True)
    phone_number = Column(String(20), unique=True, index=True, nullable=False)
    age = Column(Integer, nullable=True)
    gender = Column(String(20), nullable=True)
    lead_source = Column(String(40), nullable=False)
    trial_days = Column(Integer, nullable=False)
    start_date = Column(Date, nullable=False)
    expiry_date = Column(Date, nullable=False, index=True)
    qr_code = Column(Text, nullable=True, unique=True)
    attendance_count = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="Active", nullable=False, index=True)
    converted_to_member = Column(Boolean, default=False, nullable=False)
    created_by = Column(String(150), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    trial_attendance_records = relationship("TrialAttendance", back_populates="trial_member", cascade="all, delete-orphan")
    qr_access_logs = relationship("QRAccessLog", back_populates="trial_member", cascade="all, delete-orphan")
    conversion_logs = relationship("ConversionLog", back_populates="trial_member", cascade="all, delete-orphan")


class TrialAttendance(Base):
    __tablename__ = "trial_attendance"
    __table_args__ = (
        UniqueConstraint("tenant_id", "trial_member_id", "attendance_date", name="uq_trial_attendance_member_day"),
    )

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    trial_member_id = Column(Integer, ForeignKey("trial_members.id"), nullable=False, index=True)
    attendance_date = Column(Date, nullable=False, index=True)
    check_in_time = Column(DateTime, default=datetime.utcnow, nullable=False)
    qr_verified = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    trial_member = relationship("TrialMember", back_populates="trial_attendance_records")


class QRAccessLog(Base):
    __tablename__ = "qr_access_logs"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    trial_member_id = Column(Integer, ForeignKey("trial_members.id"), nullable=True, index=True)
    qr_scan_time = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    scan_status = Column(String(20), nullable=False, index=True)
    ip_address = Column(String(80), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    trial_member = relationship("TrialMember", back_populates="qr_access_logs")


class ConversionLog(Base):
    __tablename__ = "conversion_logs"
    __table_args__ = (
        UniqueConstraint("tenant_id", "trial_member_id", name="uq_conversion_trial_once"),
    )

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    trial_member_id = Column(Integer, ForeignKey("trial_members.id"), nullable=False, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False, index=True)
    converted_by = Column(String(150), nullable=True, index=True)
    conversion_date = Column(Date, nullable=False, index=True)
    membership_plan = Column(String(100), nullable=False)
    revenue_generated = Column(Float, default=0.0, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    trial_member = relationship("TrialMember", back_populates="conversion_logs")
    member = relationship("Member")


class LeadConversionAnalytics(Base):
    __tablename__ = "lead_conversion_analytics"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, unique=True, index=True)
    total_trials = Column(Integer, default=0, nullable=False)
    total_converted = Column(Integer, default=0, nullable=False)
    conversion_rate = Column(Float, default=0.0, nullable=False)
    best_lead_source = Column(String(40), nullable=True)
    monthly_conversion_growth = Column(Float, default=0.0, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class ReceptionistPerformance(Base):
    __tablename__ = "receptionist_performance"
    __table_args__ = (
        UniqueConstraint("tenant_id", "receptionist_id", name="uq_receptionist_performance_tenant_user"),
    )

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    receptionist_id = Column(String(150), nullable=False, index=True)
    total_trials_created = Column(Integer, default=0, nullable=False)
    total_conversions = Column(Integer, default=0, nullable=False)
    total_revenue_generated = Column(Float, default=0.0, nullable=False)
    conversion_rate = Column(Float, default=0.0, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class CRMReport(Base):
    __tablename__ = "crm_reports"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    report_name = Column(String(150), nullable=False)
    report_type = Column(String(50), nullable=False, index=True)
    generated_by = Column(String(150), nullable=True, index=True)
    generated_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    file_path = Column(String(255), nullable=True)


class TrialExport(Base):
    __tablename__ = "trial_exports"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    export_type = Column(String(50), nullable=False, index=True)
    export_status = Column(String(30), default="Generated", nullable=False, index=True)
    generated_by = Column(String(150), nullable=True, index=True)
    generated_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)


class LeadSourceAnalytics(Base):
    __tablename__ = "lead_source_analytics"
    __table_args__ = (
        UniqueConstraint("tenant_id", "lead_source", name="uq_lead_source_analytics_tenant_source"),
    )

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False, index=True)
    lead_source = Column(String(40), nullable=False, index=True)
    total_trials = Column(Integer, default=0, nullable=False)
    total_conversions = Column(Integer, default=0, nullable=False)
    conversion_rate = Column(Float, default=0.0, nullable=False)
    revenue_generated = Column(Float, default=0.0, nullable=False)
