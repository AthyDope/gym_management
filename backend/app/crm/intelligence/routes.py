from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles
from app.crm.intelligence.service import intelligence_dashboard
from app.database.database import Base, get_db

router = APIRouter(prefix="/api/crm/intelligence", tags=["crm-intelligence"])


def get_bi_db(db: Session = Depends(get_db)) -> Session:
    Base.metadata.create_all(bind=db.get_bind())
    return db


def filters(
    lead_source: str = Query(default="All"),
    receptionist: str = Query(default="All"),
    conversion_status: str = Query(default="All"),
    revenue_min: Optional[float] = Query(default=None, ge=0),
    revenue_max: Optional[float] = Query(default=None, ge=0),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    trial_duration: Optional[int] = Query(default=None, ge=1, le=7),
    attendance_min: Optional[int] = Query(default=None, ge=0),
) -> dict:
    return {
        "lead_source": lead_source,
        "receptionist": receptionist,
        "conversion_status": conversion_status,
        "revenue_min": revenue_min,
        "revenue_max": revenue_max,
        "date_from": date_from,
        "date_to": date_to,
        "trial_duration": trial_duration,
        "attendance_min": attendance_min,
    }


@router.get("/dashboard")
def dashboard(
    filter_values: dict = Depends(filters),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_bi_db),
):
    return intelligence_dashboard(
        db,
        current_user.gym_id,
        filter_values,
        current_email=current_user.email,
        limited_to_self=current_user.role == "RECEPTIONIST",
    )
