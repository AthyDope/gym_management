from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import List
from datetime import date, datetime
import uuid

from app.database.database import get_db
from app.models.models import Attendance, Member
from app.schemas.schemas import AttendanceCreate, AttendanceResponse
from app.services.qr_service import generate_member_qr
from app.services.export_service import export_payments_to_excel  # We can re-use or create a new export for attendance. Let's create a specific one below.

import pandas as pd
from io import BytesIO

router = APIRouter(prefix="/api/attendance", tags=["attendance"])

def export_attendance_to_excel(attendance_data: List[dict]) -> BytesIO:
    df = pd.DataFrame(attendance_data)
    if not df.empty:
        df.rename(columns={
            'member_name': 'Member Name',
            'member_code': 'Member ID',
            'attendance_date': 'Date',
            'check_in_time': 'Time',
            'attendance_status': 'Status',
            'scan_method': 'Method'
        }, inplace=True)
        cols = ['Member Name', 'Member ID', 'Date', 'Time', 'Status', 'Method']
        df = df[[c for c in cols if c in df.columns]]
    
    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Attendance')
    buffer.seek(0)
    return buffer


@router.post("/scan", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
def scan_attendance(member_code: str = None, member_name: str = None, scan_method: str = "QR", db: Session = Depends(get_db)):
    """
    Scans a member by QR code or manual lookup (by ID or name).
    1. Checks if member exists (by ID or name)
    2. Checks if membership is expired
    3. Checks if attendance is already marked today
    """
    # Search member by code (ID) or name
    member = None
    if member_code:
        member = db.query(Member).filter(Member.member_id == member_code).first()
    elif member_name:
        member = db.query(Member).filter(Member.full_name.ilike(f"%{member_name}%")).first()
    
    if not member:
        raise HTTPException(status_code=404, detail="Member not found. Please check the ID or name.")

    marked_at = datetime.now()
    today = marked_at.date()
    
    # Validation 1: Check Expiry
    if member.expiry_date < today:
        raise HTTPException(status_code=403, detail="Membership Expired — Please Renew")

    # Validation 2: Check Duplicate
    existing_scan = db.query(Attendance).filter(
        Attendance.member_id == member.id,
        Attendance.attendance_date == today
    ).first()
    
    if existing_scan:
        raise HTTPException(status_code=400, detail="Attendance already marked today")

    # Log Attendance
    attendance_id = f"ATN-{uuid.uuid4().hex[:8].upper()}"
    new_attendance = Attendance(
        attendance_id=attendance_id,
        member_id=member.id,
        attendance_date=today,
        check_in_time=marked_at,
        created_at=marked_at,
        attendance_status="Present",
        scan_method=scan_method
    )
    
    db.add(new_attendance)
    db.commit()
    db.refresh(new_attendance)
    return new_attendance


@router.get("/search")
def search_members(search: str = Query(default=""), limit: int = 10, db: Session = Depends(get_db)):
    """
    Search members by name or ID for autocomplete in manual attendance.
    Works with both SQLite and PostgreSQL.
    """
    if not search or len(search.strip()) == 0:
        return []
    
    search_term = f"%{search.strip().lower()}%"
    
    try:
        members = db.query(Member).filter(
            (func.lower(Member.full_name).like(search_term)) |
            (func.lower(Member.member_id).like(search_term))
        ).limit(limit).all()
    except Exception as e:
        print(f"Search error: {e}")
        return []
    
    result = []
    for m in members:
        result.append({
            "id": m.id,
            "member_id": m.member_id,
            "full_name": m.full_name,
            "email": m.email,
            "expiry_date": str(m.expiry_date)  # Convert date to string
        })
    return result


@router.get("/qr/{member_code}")
def get_member_qr(member_code: str, db: Session = Depends(get_db)):
    """
    Returns an image response API containing the generated QR code.
    """
    member = db.query(Member).filter(Member.member_id == member_code).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
        
    qr_buffer = generate_member_qr(member.member_id)
    
    return StreamingResponse(
        qr_buffer,
        media_type="image/png"
    )


@router.get("/all")
def get_attendance_history(
    skip: int = 0, 
    limit: int = 100, 
    search: str = Query(default=""),
    db: Session = Depends(get_db)
):
    """Get rich attendance history joined with member details."""
    query = db.query(Attendance, Member).join(Member, Attendance.member_id == Member.id)
    
    if search:
        query = query.filter(Member.full_name.ilike(f"%{search}%"))
        
    rows = query.order_by(desc(Attendance.check_in_time)).offset(skip).limit(limit).all()
    
    result = []
    for a, m in rows:
        result.append({
            "id": a.id,
            "attendance_id": a.attendance_id,
            "member_id": m.id,
            "member_name": m.full_name,
            "member_code": m.member_id,
            "profile_photo": m.profile_photo,
            "attendance_date": a.attendance_date,
            "check_in_time": a.check_in_time,
            "attendance_status": a.attendance_status,
            "scan_method": a.scan_method
        })
    return result


@router.get("/analytics")
def get_attendance_analytics(db: Session = Depends(get_db)):
    """Returns daily check-in counts for the last 7 days."""
    from datetime import timedelta
    today = date.today()
    result = []
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        count = db.query(func.count(Attendance.id)).filter(
            Attendance.attendance_date == day
        ).scalar()
        result.append({
            "date": day.strftime("%a"),
            "full_date": day.isoformat(),
            "checkins": count or 0
        })
    return result


@router.get("/stats/today")
def get_today_stats(db: Session = Depends(get_db)):
    """Returns check-in count for today and this week."""
    today = date.today()
    from datetime import timedelta
    week_start = today - timedelta(days=today.weekday())
    today_count = db.query(func.count(Attendance.id)).filter(
        Attendance.attendance_date == today
    ).scalar()
    week_count = db.query(func.count(Attendance.id)).filter(
        Attendance.attendance_date >= week_start
    ).scalar()
    days_so_far = today.weekday() + 1
    weekly_avg = round(week_count / days_so_far, 1) if days_so_far > 0 else 0
    return {
        "today": today_count or 0,
        "this_week": week_count or 0,
        "weekly_avg": weekly_avg
    }


@router.get("/export/excel")
def export_attendance(db: Session = Depends(get_db)):
    """Export attendance reports to Excel."""
    rows = db.query(Attendance, Member).join(Member, Attendance.member_id == Member.id).order_by(desc(Attendance.check_in_time)).all()
    
    data = []
    for a, m in rows:
        data.append({
            "member_name": m.full_name,
            "member_code": m.member_id,
            "attendance_date": a.attendance_date,
            "check_in_time": a.check_in_time.strftime("%I:%M %p"),
            "attendance_status": a.attendance_status,
            "scan_method": a.scan_method
        })
        
    excel_buffer = export_attendance_to_excel(data)
    return StreamingResponse(
        excel_buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=attendance_export.xlsx"}
    )
