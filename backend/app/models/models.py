from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Float, Text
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
    invoice_status = Column(String(20), default="Generated")
    
    member = relationship("Member", back_populates="invoices")
    payment = relationship("Payment", back_populates="invoice")

class Transaction(Base):
    __tablename__ = "transactions"
    
    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(100), unique=True, index=True, nullable=False)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    amount = Column(Float, nullable=False)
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
    payment_method = Column(String(50))
    
    member = relationship("Member", back_populates="renewals")
