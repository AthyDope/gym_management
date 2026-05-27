import hashlib
import os
import secrets
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Iterable, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from passlib.exc import UnknownHashError
from sqlalchemy.orm import Session

from app.platform.database import get_platform_db
from app.platform.models import Gym, GymOwner, ReceptionistAccount, RefreshToken, SuperAdmin

security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "30"))
REFRESH_TOKEN_DAYS = int(os.getenv("REFRESH_TOKEN_DAYS", "14"))


@dataclass
class AuthContext:
    user_id: int
    role: str
    email: str
    tenant_id: Optional[int] = None
    gym_id: Optional[int] = None
    subdomain: Optional[str] = None
    db_name: Optional[str] = None
    permissions: tuple[str, ...] = ()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return pwd_context.verify(password, password_hash)
    except UnknownHashError:
        # Backward compatibility for earlier seeded local accounts.
        # Format: pbkdf2_sha256$iterations$salt$hex_digest
        if not password_hash.startswith("pbkdf2_sha256$"):
            return False
        try:
            _, iterations, salt, digest = password_hash.split("$", 3)
            candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iterations)).hex()
            return secrets.compare_digest(candidate, digest)
        except Exception:
            return False


def validate_password_strength(password: str) -> None:
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if not any(char.isdigit() for char in password):
        raise HTTPException(status_code=400, detail="Password must include at least one number")
    if not any(char.isalpha() for char in password):
        raise HTTPException(status_code=400, detail="Password must include at least one letter")


def _jwt_secret() -> str:
    return os.getenv("JWT_SECRET_KEY", os.getenv("SECRET_KEY", "change-this-secret"))


def create_access_token(payload: dict, expires_minutes: int = ACCESS_TOKEN_MINUTES) -> str:
    expires_at = datetime.utcnow() + timedelta(minutes=expires_minutes)
    body = {**payload, "type": "access", "exp": expires_at, "iat": datetime.utcnow()}
    return jwt.encode(body, _jwt_secret(), algorithm=ALGORITHM)


def create_refresh_token(db: Session, user_id: int, role: str, gym_id: Optional[int] = None) -> str:
    raw_token = secrets.token_urlsafe(48)
    token_hash = hash_token(raw_token)
    db.add(RefreshToken(
        user_id=user_id,
        role=role,
        gym_id=gym_id,
        token_hash=token_hash,
        expires_at=datetime.utcnow() + timedelta(days=REFRESH_TOKEN_DAYS),
    ))
    db.commit()
    return raw_token


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, _jwt_secret(), algorithms=[ALGORITHM])
        if payload.get("type") != "access":
            raise JWTError("Invalid token type")
        return payload
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token") from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_platform_db),
) -> AuthContext:
    payload = decode_access_token(credentials.credentials)
    role = payload.get("role")
    user_id = int(payload.get("sub"))
    gym_id = payload.get("gym_id")

    if role == "SUPER_ADMIN":
        user = db.query(SuperAdmin).filter(SuperAdmin.id == user_id).first()
        gym = None
    elif role == "GYM_OWNER":
        user = db.query(GymOwner).filter(GymOwner.id == user_id).first()
        gym = user.gym if user else None
    elif role == "RECEPTIONIST":
        user = db.query(ReceptionistAccount).filter(ReceptionistAccount.id == user_id).first()
        gym = user.gym if user else None
    else:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unknown role")

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found")
    if user.account_status != "Active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {user.account_status}")
    if gym and (
        gym.gym_status != "Active"
        or not gym.subscription
        or gym.subscription.subscription_status != "Active"
        or gym.subscription.subscription_expiry < date.today()
    ):
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Subscription Expired. Contact Administrator.")
    if gym_id and gym and int(gym_id) != gym.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant mismatch")

    permissions = tuple((user.permissions or "").split(",")) if getattr(user, "permissions", None) else ()
    return AuthContext(
        user_id=user.id,
        role=role,
        email=user.email,
        tenant_id=gym.id if gym else None,
        gym_id=gym.id if gym else None,
        subdomain=gym.subdomain if gym else None,
        db_name=gym.db_name if gym else None,
        permissions=permissions,
    )


def require_roles(*roles: str):
    def dependency(current_user: AuthContext = Depends(get_current_user)) -> AuthContext:
        if current_user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission for this action")
        return current_user

    return dependency


def require_super_admin(current_user: AuthContext = Depends(require_roles("SUPER_ADMIN"))) -> AuthContext:
    return current_user


def require_tenant_user(current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST"))) -> AuthContext:
    if not current_user.gym_id or not current_user.db_name:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant context required")
    return current_user


def require_any_role(roles: Iterable[str]):
    return require_roles(*tuple(roles))
