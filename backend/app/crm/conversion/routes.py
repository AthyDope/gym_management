from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles
from app.crm.analytics.service import conversion_dashboard
from app.crm.conversion.service import conversion_prefill, serialize_conversion_log
from app.crm.pipeline.service import conversion_pipeline
from app.database.database import Base, get_db
from app.models.models import ConversionLog, TrialMember

router = APIRouter(prefix="/api/crm/conversions", tags=["trial-conversions"])


def get_conversion_db(db: Session = Depends(get_db)) -> Session:
    Base.metadata.create_all(bind=db.get_bind())
    return db


@router.get("/prefill/{trial_id}")
def get_prefill(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_conversion_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id, TrialMember.tenant_id == current_user.gym_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    return conversion_prefill(trial)


@router.get("/logs")
def logs(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_conversion_db),
):
    rows = db.query(ConversionLog).filter(ConversionLog.tenant_id == current_user.gym_id).order_by(ConversionLog.created_at.desc()).limit(limit).all()
    return [serialize_conversion_log(row) for row in rows]


@router.get("/analytics")
def analytics(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_conversion_db),
):
    return conversion_dashboard(db, current_user.gym_id)


@router.get("/pipeline")
def pipeline(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_conversion_db),
):
    return conversion_pipeline(db, current_user.gym_id)
