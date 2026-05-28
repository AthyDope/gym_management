from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles
from app.crm.schemas import TrialConvertPayload, TrialMemberCreate, TrialMemberResponse, TrialMemberUpdate
from app.crm.service import (
    analytics,
    convert_trial_to_member,
    create_trial_member,
    expire_due_trials,
    serialize_trial,
    source_chart,
    trial_query,
    update_trial_member,
)
from app.database.database import Base, get_db
from app.models.models import TrialMember

router = APIRouter(prefix="/api/crm/trial-members", tags=["trial-members"])


def get_tenant_crm_db(db: Session = Depends(get_db)) -> Session:
    Base.metadata.create_all(bind=db.get_bind())
    return db


@router.post("", response_model=TrialMemberResponse, status_code=status.HTTP_201_CREATED)
def add_trial_member(
    payload: TrialMemberCreate,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = create_trial_member(db, payload, current_user.gym_id, current_user.email)
    return serialize_trial(trial)


@router.get("")
def list_trial_members(
    search: str = Query(default=""),
    status_filter: str = Query(default="All"),
    lead_source: str = Query(default="All"),
    expiry_filter: str = Query(default="All"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    expire_due_trials(db)
    rows = trial_query(db, search, status_filter, lead_source, expiry_filter).order_by(TrialMember.created_at.desc()).offset(skip).limit(limit).all()
    return [serialize_trial(row) for row in rows]


@router.get("/analytics")
def trial_analytics(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    return {**analytics(db), "lead_sources": source_chart(db)}


@router.get("/{trial_id}", response_model=TrialMemberResponse)
def get_trial_member(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    return serialize_trial(trial)


@router.put("/{trial_id}", response_model=TrialMemberResponse)
def edit_trial_member(
    trial_id: int,
    payload: TrialMemberUpdate,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    return serialize_trial(update_trial_member(db, trial, payload))


@router.delete("/{trial_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trial_member(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    db.delete(trial)
    db.commit()
    return None


@router.post("/{trial_id}/attendance", response_model=TrialMemberResponse)
def mark_trial_attendance(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    if trial.status != "Active":
        raise HTTPException(status_code=400, detail="Only active trials can mark attendance")
    trial.attendance_count += 1
    db.commit()
    db.refresh(trial)
    return serialize_trial(trial)


@router.post("/{trial_id}/mark-expired", response_model=TrialMemberResponse)
def mark_trial_expired(
    trial_id: int,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    trial.status = "Expired"
    db.commit()
    db.refresh(trial)
    return serialize_trial(trial)


@router.post("/{trial_id}/convert")
def convert_trial(
    trial_id: int,
    payload: TrialConvertPayload,
    current_user: AuthContext = Depends(require_roles("GYM_OWNER", "RECEPTIONIST")),
    db: Session = Depends(get_tenant_crm_db),
):
    trial = db.query(TrialMember).filter(TrialMember.id == trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Trial member not found")
    return convert_trial_to_member(db, trial, payload, current_user.gym_id, current_user.email)
