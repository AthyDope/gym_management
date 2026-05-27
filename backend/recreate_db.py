import os
from sqlalchemy import text
from app.database.database import engine, Base
from app.models.models import Invoice, Transaction, Payment, Member, Attendance, Renewal

def update_db():
    print("Dropping all tables...")
    Base.metadata.drop_all(bind=engine)
    
    print("Creating new tables...")
    Base.metadata.create_all(bind=engine)
    
    print("Database update complete!")

if __name__ == "__main__":
    update_db()
