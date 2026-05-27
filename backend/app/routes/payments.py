from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import List
from datetime import date, datetime
import uuid

from app.database.database import get_db
from app.models.models import Payment, Member, Invoice, Transaction
from app.schemas.schemas import PaymentCreate, PaymentResponse
from app.services.invoice_service import generate_invoice_pdf
from app.services.export_service import export_payments_to_excel
from pydantic import BaseModel

router = APIRouter(prefix="/api/payments", tags=["payments"])

class PaymentWithMember(BaseModel):
    id: int
    payment_id: str | None
    member_id: int
    member_name: str
    member_code: str
    amount: float
    payment_method: str
    payment_status: str
    package_name: str | None
    invoice_number: str | None
    payment_date: date
    due_date: date | None
    notes: str | None

    class Config:
        from_attributes = True

@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
def add_payment(payment: PaymentCreate, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == payment.member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
        
    # Generate unique IDs
    payment_id = f"PAY-{uuid.uuid4().hex[:8].upper()}"
    invoice_number = payment.invoice_number or f"INV-{uuid.uuid4().hex[:8].upper()}"

    new_payment = Payment(
        **payment.model_dump(exclude={'invoice_number'}),
        payment_id=payment_id,
        invoice_number=invoice_number
    )
    db.add(new_payment)
    db.flush() # flush to get new_payment.id

    # Create Invoice record
    new_invoice = Invoice(
        invoice_number=invoice_number,
        member_id=member.id,
        payment_id=new_payment.id,
        total_amount=new_payment.amount,
        invoice_status="Generated" if new_payment.payment_status == "Paid" else "Pending"
    )
    db.add(new_invoice)

    # Create Transaction log
    transaction_id = f"TXN-{uuid.uuid4().hex[:12].upper()}"
    new_txn = Transaction(
        transaction_id=transaction_id,
        member_id=member.id,
        amount=new_payment.amount,
        payment_method=new_payment.payment_method,
        transaction_status="Completed" if new_payment.payment_status == "Paid" else "Pending"
    )
    db.add(new_txn)

    db.commit()
    db.refresh(new_payment)
    return new_payment

@router.get("/all", response_model=List[PaymentWithMember])
def get_all_payments(
    skip: int = 0,
    limit: int = 50,
    search: str = Query(default=""),
    status_filter: str = Query(default=""),
    db: Session = Depends(get_db)
):
    query = db.query(Payment, Member).join(Member, Payment.member_id == Member.id)

    if search:
        query = query.filter(Member.full_name.ilike(f"%{search}%"))
        
    if status_filter and status_filter != "All Status":
        query = query.filter(Payment.payment_status == status_filter)

    rows = query.order_by(desc(Payment.payment_date)).offset(skip).limit(limit).all()

    result = []
    for p, m in rows:
        result.append({
            "id": p.id,
            "payment_id": p.payment_id,
            "member_id": p.member_id,
            "member_name": m.full_name,
            "member_code": m.member_id,
            "amount": p.amount,
            "payment_method": p.payment_method,
            "payment_status": p.payment_status,
            "package_name": p.package_name,
            "invoice_number": p.invoice_number,
            "payment_date": p.payment_date,
            "due_date": p.due_date,
            "notes": p.notes,
        })
    return result

@router.get("/summary")
def get_payment_summary(db: Session = Depends(get_db)):
    today = date.today()
    first_day = today.replace(day=1)

    total = db.query(func.sum(Payment.amount)).filter(Payment.payment_status == "Paid").scalar() or 0.0
    pending = db.query(func.sum(Payment.amount)).filter(Payment.payment_status == "Pending").scalar() or 0.0
    this_month = db.query(func.sum(Payment.amount)).filter(
        Payment.payment_date >= first_day, Payment.payment_status == "Paid"
    ).scalar() or 0.0
    
    unpaid_members_count = db.query(func.count(func.distinct(Payment.member_id))).filter(Payment.payment_status == "Pending").scalar() or 0

    return {
        "totalCollected": round(float(total), 2),
        "thisMonth": round(float(this_month), 2),
        "pendingRevenue": round(float(pending), 2),
        "unpaidMembers": unpaid_members_count,
    }

@router.get("/export/excel")
def export_payments(db: Session = Depends(get_db)):
    rows = db.query(Payment, Member).join(Member, Payment.member_id == Member.id).order_by(desc(Payment.payment_date)).all()
    
    data = []
    for p, m in rows:
        data.append({
            "invoice_number": p.invoice_number,
            "member_name": m.full_name,
            "member_code": m.member_id,
            "package_name": p.package_name,
            "amount": p.amount,
            "payment_method": p.payment_method,
            "payment_status": p.payment_status,
            "payment_date": p.payment_date
        })
        
    excel_file = export_payments_to_excel(data)
    
    return StreamingResponse(
        excel_file,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=payments_export.xlsx"}
    )

@router.get("/{payment_id}/invoice")
def get_invoice_pdf(payment_id: int, db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
        
    member = db.query(Member).filter(Member.id == payment.member_id).first()
    
    branding = None
    try:
        from app.platform.database import PlatformSessionLocal
        from app.platform.models import Gym
        from app.branding.service import branding_payload, ensure_branding_records

        tenant_db_name = getattr(db.get_bind().url, "database", None)
        platform_db = PlatformSessionLocal()
        try:
            gym = platform_db.query(Gym).filter(Gym.db_name == tenant_db_name).first()
            if gym:
                ensure_branding_records(platform_db, gym)
                platform_db.commit()
                platform_db.refresh(gym)
                branding = branding_payload(gym)
        finally:
            platform_db.close()
    except Exception:
        branding = None

    pdf_buffer = generate_invoice_pdf(payment, member, branding)
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=invoice_{payment.invoice_number}.pdf"}
    )

@router.get("/transactions/all")
def get_all_transactions(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    rows = db.query(Transaction, Member).join(Member, Transaction.member_id == Member.id).order_by(desc(Transaction.created_at)).offset(skip).limit(limit).all()
    result = []
    for t, m in rows:
        result.append({
            "id": t.id,
            "transaction_id": t.transaction_id,
            "member_name": m.full_name,
            "amount": t.amount,
            "payment_method": t.payment_method,
            "transaction_status": t.transaction_status,
            "created_at": t.created_at
        })
    return result
