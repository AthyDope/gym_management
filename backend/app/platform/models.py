from datetime import date, datetime

from sqlalchemy import Column, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.platform.database import PlatformBase


class SuperAdmin(PlatformBase):
    __tablename__ = "super_admins"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column("password", String(255), nullable=False)
    role = Column(String(30), default="SUPER_ADMIN", nullable=False)
    permissions = Column(Text, default="platform:*", nullable=False)
    account_status = Column(String(30), default="Active", nullable=False)
    last_login = Column(DateTime, nullable=True)
    reset_token_hash = Column(String(255), nullable=True)
    reset_token_expiry = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Gym(PlatformBase):
    __tablename__ = "gyms"

    id = Column(Integer, primary_key=True, index=True)
    gym_name = Column(String(150), nullable=False)
    subdomain = Column(String(80), unique=True, index=True, nullable=False)
    db_name = Column(String(120), unique=True, nullable=False)
    logo = Column(String(255), nullable=True)
    gym_status = Column(String(30), default="Active", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("GymOwner", back_populates="gym", uselist=False, cascade="all, delete-orphan")
    subscription = relationship("Subscription", back_populates="gym", uselist=False, cascade="all, delete-orphan")
    subscription_payments = relationship("SubscriptionPayment", back_populates="gym", cascade="all, delete-orphan")
    access_logs = relationship("TenantAccessLog", back_populates="gym", cascade="all, delete-orphan")
    billing_history = relationship("BillingHistory", back_populates="gym", cascade="all, delete-orphan")
    revenue = relationship("PlatformRevenue", back_populates="gym", cascade="all, delete-orphan")
    receptionists = relationship("ReceptionistAccount", back_populates="gym", cascade="all, delete-orphan")
    tenant_config = relationship("TenantConfig", back_populates="gym", uselist=False, cascade="all, delete-orphan")
    branding = relationship("TenantBranding", back_populates="gym", uselist=False, cascade="all, delete-orphan")
    settings = relationship("TenantSettings", back_populates="gym", uselist=False, cascade="all, delete-orphan")
    domains = relationship("TenantDomain", back_populates="gym", cascade="all, delete-orphan")


class GymOwner(PlatformBase):
    __tablename__ = "gym_owners"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False)
    owner_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column("password", String(255), nullable=False)
    phone_number = Column(String(30), nullable=True)
    role = Column(String(30), default="GYM_OWNER", nullable=False)
    permissions = Column(Text, default="gym:*", nullable=False)
    account_status = Column(String(30), default="Active", nullable=False)
    last_login = Column(DateTime, nullable=True)
    reset_token_hash = Column(String(255), nullable=True)
    reset_token_expiry = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    gym = relationship("Gym", back_populates="owner")


class Subscription(PlatformBase):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False)
    monthly_price = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(30), nullable=False)
    subscription_start = Column(Date, nullable=False, default=date.today)
    subscription_expiry = Column(Date, nullable=False)
    next_billing_date = Column(Date, nullable=True)
    subscription_status = Column(String(30), default="Active", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    gym = relationship("Gym", back_populates="subscription")


class SubscriptionPayment(PlatformBase):
    __tablename__ = "subscription_payments"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(30), nullable=False)
    transaction_reference = Column(String(120), nullable=True)
    payment_status = Column(String(30), default="Paid", nullable=False)
    payment_date = Column(DateTime, default=datetime.utcnow, nullable=False)

    gym = relationship("Gym", back_populates="subscription_payments")


class TenantAccessLog(PlatformBase):
    __tablename__ = "tenant_access_logs"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=True, index=True)
    access_type = Column(String(80), nullable=False)
    access_status = Column(String(30), nullable=False)
    ip_address = Column(String(80), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    gym = relationship("Gym", back_populates="access_logs")


class BillingHistory(PlatformBase):
    __tablename__ = "billing_history"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False, index=True)
    event_type = Column(String(60), nullable=False)
    previous_status = Column(String(30), nullable=True)
    new_status = Column(String(30), nullable=True)
    amount = Column(Float, nullable=True)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(30), nullable=True)
    transaction_reference = Column(String(120), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    gym = relationship("Gym", back_populates="billing_history")


class PlatformRevenue(PlatformBase):
    __tablename__ = "platform_revenue"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(30), nullable=False)
    transaction_date = Column(Date, nullable=False, default=date.today)

    gym = relationship("Gym", back_populates="revenue")


class ReceptionistAccount(PlatformBase):
    __tablename__ = "receptionist_accounts"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False)
    receptionist_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column("password", String(255), nullable=False)
    phone_number = Column(String(30), nullable=True)
    role = Column(String(30), default="RECEPTIONIST", nullable=False)
    permissions = Column(Text, default="members:write,attendance:write,payments:write", nullable=False)
    account_status = Column(String(30), default="Active", nullable=False)
    last_login = Column(DateTime, nullable=True)
    reset_token_hash = Column(String(255), nullable=True)
    reset_token_expiry = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    gym = relationship("Gym", back_populates="receptionists")


class RefreshToken(PlatformBase):
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    role = Column(String(30), nullable=False)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=True)
    token_hash = Column(String(255), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class TenantConfig(PlatformBase):
    __tablename__ = "tenant_config"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), unique=True, nullable=False)
    logo = Column(String(255), nullable=True)
    gym_name = Column(String(150), nullable=False)
    invoice_branding = Column(Text, nullable=True)
    theme_primary = Column(String(20), default="#4F46E5", nullable=False)
    theme_accent = Column(String(20), default="#10B981", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    gym = relationship("Gym", back_populates="tenant_config")


class TenantBranding(PlatformBase):
    __tablename__ = "tenant_branding"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), unique=True, nullable=False, index=True)
    gym_logo = Column(String(255), nullable=True)
    gym_name = Column(String(150), nullable=False)
    primary_color = Column(String(20), default="#4F46E5", nullable=False)
    secondary_color = Column(String(20), default="#10B981", nullable=False)
    favicon = Column(String(255), nullable=True)
    invoice_footer = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    gym = relationship("Gym", back_populates="branding")


class TenantSettings(PlatformBase):
    __tablename__ = "tenant_settings"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), unique=True, nullable=False, index=True)
    timezone = Column(String(80), default="Asia/Kolkata", nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    date_format = Column(String(30), default="DD/MM/YYYY", nullable=False)
    dashboard_preferences = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    gym = relationship("Gym", back_populates="settings")


class TenantDomain(PlatformBase):
    __tablename__ = "tenant_domains"

    id = Column(Integer, primary_key=True, index=True)
    gym_id = Column(Integer, ForeignKey("gyms.id"), nullable=False, index=True)
    subdomain = Column(String(80), unique=True, index=True, nullable=False)
    custom_domain = Column(String(180), unique=True, nullable=True)
    ssl_status = Column(String(30), default="Pending", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    gym = relationship("Gym", back_populates="domains")
