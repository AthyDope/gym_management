from sqlalchemy.orm import Session
from datetime import date
from dateutil.relativedelta import relativedelta
from app.models.models import Member, Renewal, Payment
from app.schemas.schemas import RenewalCreate
from fastapi import HTTPException
import uuid

def process_renewal(db: Session, renewal_data: RenewalCreate) -> Renewal:
    # 1. Fetch member
    member = db.query(Member).filter(Member.id == renewal_data.member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    # 2. Calculate dates
    old_expiry = member.expiry_date
    today = date.today()
    
    # If the member is already expired, we add months from TODAY.
    # If they are active/expiring soon, we add months to their EXISTING expiry date.
    base_date = today if old_expiry < today else old_expiry
    new_expiry = base_date + relativedelta(months=renewal_data.duration_months)
    
    # 3. Create Renewal record
    renewal = Renewal(
        member_id=member.id,
        old_expiry_date=old_expiry,
        new_expiry_date=new_expiry,
        renewal_date=today,
        duration_months=renewal_data.duration_months,
        payment_amount=renewal_data.payment_amount,
        payment_method=renewal_data.payment_method
    )
    db.add(renewal)
    
    # 4. Create Payment record for tracking revenue
    invoice = f"REN-{uuid.uuid4().hex[:8].upper()}"
    payment = Payment(
        member_id=member.id,
        amount=renewal_data.payment_amount,
        payment_method=renewal_data.payment_method,
        payment_status="Paid",
        invoice_number=invoice,
        payment_date=today
    )
    db.add(payment)
    
    # 5. Update Member's expiry date
    member.expiry_date = new_expiry
    
    # Commit transaction
    db.commit()
    db.refresh(renewal)
    return renewal
