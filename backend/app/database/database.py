import os
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
from fastapi import Request
from app.database.database_manager import get_tenant_db_manager

# Load environment variables from .env file
load_dotenv()

# Fetch the database URL; provide a fallback for testing if not found
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/gymflow_db")

# Create the SQLAlchemy engine. 
# The engine is the starting point for any SQLAlchemy application.
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(SQLALCHEMY_DATABASE_URL)

# Create a SessionLocal class. 
# Each instance of this class will be a database session.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create a Base class.
# All our database models will inherit from this Base class.
Base = declarative_base()

def get_db(request: Request = None):
    db = None
    if request and getattr(request.state, "tenant", None):
        db = get_tenant_db_manager().get_session(request.state.tenant["db_name"])
    else:
        auth_header = request.headers.get("authorization") if request else None
        if auth_header and auth_header.lower().startswith("bearer "):
            try:
                from app.auth.security import decode_access_token

                payload = decode_access_token(auth_header.split(" ", 1)[1])
                if payload.get("role") in {"GYM_OWNER", "RECEPTIONIST"} and payload.get("db_name"):
                    db = get_tenant_db_manager().get_session(payload["db_name"])
            except Exception:
                db = None
        if db is None:
            db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
