from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
import os
import shutil
from datetime import date
from dateutil.relativedelta import relativedelta

from app.database.database import get_db
from app.models.models import Member, Renewal
from app.schemas.schemas import MemberCreate, MemberResponse, MemberUpdate, RenewalCreate, RenewalResponse
from app.services.membership_service import attach_dynamic_status
from app.services.renewal_service import process_renewal

router = APIRouter(prefix="/api/members", tags=["members"])

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def generate_member_id(db: Session) -> str:
    last_member = db.query(Member).order_by(Member.id.desc()).first()
    if not last_member:
        return "MEM1001"
    
    last_id_str = last_member.member_id
    try:
        num = int(last_id_str.replace("MEM", ""))
        return f"MEM{num + 1}"
    except:
        return f"MEM1001"

@router.post("/", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member(member: MemberCreate, db: Session = Depends(get_db)):
    calculated_expiry = member.joining_date + relativedelta(months=member.duration_months)
    new_member_id = generate_member_id(db)
    
    db_member = Member(
        member_id=new_member_id,
        expiry_date=calculated_expiry,
        full_name=member.full_name,
        phone_number=member.phone_number,
        email=member.email,
        gender=member.gender,
        age=member.age,
        address=member.address,
        emergency_contact=member.emergency_contact,
        joining_date=member.joining_date,
        membership_plan=member.membership_plan,
        membership_status=member.membership_status,
        profile_photo=member.profile_photo
    )
    
    db.add(db_member)
    db.commit()
    db.refresh(db_member)
    return attach_dynamic_status(db_member)

@router.post("/upload-photo")
async def upload_photo(file: UploadFile = File(...)):
    file_location = f"{UPLOAD_DIR}/{file.filename}"
    with open(file_location, "wb+") as file_object:
        shutil.copyfileobj(file.file, file_object)
    return {"url": f"/uploads/{file.filename}"}

@router.get("/", response_model=List[MemberResponse])
def get_all_members(
    skip: int = 0, 
    limit: int = 100, 
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Member)
    if search:
        query = query.filter(
            or_(
                Member.full_name.ilike(f"%{search}%"),
                Member.member_id.ilike(f"%{search}%")
            )
        )
    
    members = query.offset(skip).limit(limit).all()
    
    # Process dynamic status
    for m in members:
        attach_dynamic_status(m)
        
    # Python-level filter for dynamic status since it's not a direct SQL column query
    if status_filter and status_filter != "All Status" and status_filter != "":
        members = [m for m in members if m.dynamic_status == status_filter]
        
    return members

@router.get("/{member_id}", response_model=MemberResponse)
def get_single_member(member_id: int, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == member_id).first()
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found")
    return attach_dynamic_status(member)

@router.put("/{member_id}", response_model=MemberResponse)
def update_member(member_id: int, member_update: MemberUpdate, db: Session = Depends(get_db)):
    db_member = db.query(Member).filter(Member.id == member_id).first()
    if not db_member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    update_data = member_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_member, key, value)
        
    db.commit()
    db.refresh(db_member)
    return attach_dynamic_status(db_member)

@router.delete("/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_member(member_id: int, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == member_id).first()
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found")
    db.delete(member)
    db.commit()
    return None

@router.post("/{member_id}/renew", response_model=RenewalResponse)
def renew_membership(member_id: int, renewal: RenewalCreate, db: Session = Depends(get_db)):
    if member_id != renewal.member_id:
        raise HTTPException(status_code=400, detail="ID mismatch")
    return process_renewal(db, renewal)

@router.get("/{member_id}/renewals", response_model=List[RenewalResponse])
def get_member_renewals(member_id: int, db: Session = Depends(get_db)):
    return db.query(Renewal).filter(Renewal.member_id == member_id).order_by(Renewal.renewal_date.desc()).all()
