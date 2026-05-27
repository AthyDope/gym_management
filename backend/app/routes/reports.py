from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List
from sqlalchemy import func

from app.database.database import get_db
from app.models.models import Member, Payment, Attendance
from app.services.export_service import (
    export_members_to_excel,
    export_payments_to_excel,
    export_attendance_to_excel,
    export_revenue_report_to_excel
)

router = APIRouter(prefix="/api/reports", tags=["reports"])

@router.get("/members/excel")
def download_members_excel(db: Session = Depends(get_db)):
    members = db.query(Member).all()
    members_data = []
    for m in members:
        members_data.append({
            "member_id": m.member_id,
            "full_name": m.full_name,
            "phone_number": m.phone_number,
            "email": m.email,
            "joining_date": m.joining_date.isoformat() if m.joining_date else None,
            "expiry_date": m.expiry_date.isoformat() if m.expiry_date else None,
            "membership_plan": m.membership_plan,
            "membership_status": m.membership_status
        })
        
    buffer = export_members_to_excel(members_data)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=members_report.xlsx"}
    )

@router.get("/payments/excel")
def download_payments_excel(db: Session = Depends(get_db)):
    payments = db.query(Payment, Member).join(Member, Payment.member_id == Member.id).all()
    payments_data = []
    for p, m in payments:
        payments_data.append({
            "invoice_number": p.invoice_number,
            "member_name": m.full_name,
            "member_code": m.member_id,
            "amount": p.amount,
            "payment_method": p.payment_method,
            "payment_status": p.payment_status,
            "payment_date": p.payment_date.isoformat() if p.payment_date else None,
            "package_name": p.package_name
        })
        
    buffer = export_payments_to_excel(payments_data)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=payments_report.xlsx"}
    )

@router.get("/revenue/excel")
def download_revenue_excel(db: Session = Depends(get_db)):
    # Group payments by month (SQLite compatible via func.strftime)
    # Using python to group if using mixed DB engines to ensure compatibility
    payments = db.query(Payment).all()
    revenue_dict = {}
    
    for p in payments:
        if not p.payment_date:
            continue
        month = p.payment_date.strftime("%Y-%m")
        if month not in revenue_dict:
            revenue_dict[month] = {"total_revenue": 0, "payment_count": 0}
        revenue_dict[month]["total_revenue"] += p.amount
        revenue_dict[month]["payment_count"] += 1
        
    revenue_data = []
    for month, data in sorted(revenue_dict.items(), reverse=True):
        revenue_data.append({
            "month": month,
            "total_revenue": data["total_revenue"],
            "payment_count": data["payment_count"]
        })
        
    buffer = export_revenue_report_to_excel(revenue_data)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=revenue_report.xlsx"}
    )
