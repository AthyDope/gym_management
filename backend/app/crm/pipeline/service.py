from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.crm.service import serialize_trial
from app.models.models import TrialMember


def pipeline_stage_for(trial: TrialMember) -> str:
    if trial.status == "Enrolled":
        return "Converted"
    if trial.status == "Expired":
        return "Expired"
    if trial.created_at.date() == date.today():
        return "New Trial"
    if trial.expiry_date <= date.today() + timedelta(days=2):
        return "Expiring Soon"
    return "Active Trial"


def conversion_pipeline(db: Session, tenant_id: int) -> list[dict]:
    stages = ["New Trial", "Active Trial", "Expiring Soon", "Converted", "Expired"]
    grouped = {stage: [] for stage in stages}
    rows = db.query(TrialMember).filter(TrialMember.tenant_id == tenant_id).order_by(TrialMember.created_at.desc()).all()
    for trial in rows:
        grouped[pipeline_stage_for(trial)].append(serialize_trial(trial))
    return [{"stage": stage, "count": len(grouped[stage]), "trials": grouped[stage]} for stage in stages]
