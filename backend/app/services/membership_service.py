from datetime import date, timedelta
from app.models.models import Member

def get_dynamic_status(expiry_date: date) -> str:
    """
    Calculates membership status dynamically.
    - If expiry_date > today -> Active
    - If expiry_date < today -> Expired
    - If expiry_date within 7 days -> Expiring Soon
    """
    today = date.today()
    if expiry_date < today:
        return "Expired"
    
    # Check if expiring within 7 days
    if today <= expiry_date <= today + timedelta(days=7):
        return "Expiring Soon"
        
    return "Active"

def attach_dynamic_status(member: Member) -> Member:
    """
    Helper to inject the dynamic status into the SQLAlchemy model
    before returning it via Pydantic schema.
    """
    member.dynamic_status = get_dynamic_status(member.expiry_date)
    return member
