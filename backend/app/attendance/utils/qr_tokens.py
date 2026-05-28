import base64
import io
import os
from datetime import datetime, time

import qrcode
from fastapi import HTTPException, status
from jose import JWTError, jwt

from app.auth.security import ALGORITHM
from app.models.models import TrialMember


def _qr_secret() -> str:
    return os.getenv("QR_SECRET_KEY", os.getenv("JWT_SECRET_KEY", os.getenv("SECRET_KEY", "change-this-secret")))


def create_trial_qr_token(trial: TrialMember) -> str:
    expires_at = datetime.combine(trial.expiry_date, time.max)
    payload = {
        "type": "trial_attendance",
        "tenant_id": trial.tenant_id,
        "trial_member_id": trial.id,
        "expiry_date": trial.expiry_date.isoformat(),
        "exp": expires_at,
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, _qr_secret(), algorithm=ALGORITHM)


def decode_trial_qr_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, _qr_secret(), algorithms=[ALGORITHM])
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid QR") from exc
    if payload.get("type") != "trial_attendance":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid QR")
    return payload


def build_qr_payload(trial: TrialMember, token: str) -> dict:
    return {
        "trial_member_id": trial.id,
        "tenant_id": trial.tenant_id,
        "expiry_date": trial.expiry_date.isoformat(),
        "token": token,
    }


def render_qr_data_url(payload: dict) -> str:
    qr = qrcode.QRCode(version=1, box_size=8, border=3)
    qr.add_data(payload)
    qr.make(fit=True)
    image = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"
