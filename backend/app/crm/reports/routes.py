from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.security import AuthContext, require_roles
from app.database.database import Base, get_db
from app.models.models import CRMReport, TrialExport

router = APIRouter(prefix="/api/crm/reports", tags=["crm-reports"])


def get_report_db(db: Session = Depends(get_db)) -> Session:
    Base.metadata.create_all(bind=db.get_bind())
    return db


@router.get("")
def reports(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_report_db),
):
    rows = db.query(CRMReport).filter(CRMReport.tenant_id == current_user.gym_id).order_by(CRMReport.generated_at.desc()).limit(100).all()
    return [
        {
            "id": row.id,
            "report_name": row.report_name,
            "report_type": row.report_type,
            "generated_by": row.generated_by,
            "generated_at": row.generated_at,
            "file_path": row.file_path,
        }
        for row in rows
    ]


@router.get("/exports")
def exports(
    current_user: AuthContext = Depends(require_roles("GYM_OWNER")),
    db: Session = Depends(get_report_db),
):
    rows = db.query(TrialExport).filter(TrialExport.tenant_id == current_user.gym_id).order_by(TrialExport.generated_at.desc()).limit(100).all()
    return [
        {
            "id": row.id,
            "export_type": row.export_type,
            "export_status": row.export_status,
            "generated_by": row.generated_by,
            "generated_at": row.generated_at,
        }
        for row in rows
    ]
