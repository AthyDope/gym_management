import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

PLATFORM_DATABASE_URL = os.getenv("PLATFORM_DATABASE_URL", "sqlite:///./platform.db")

connect_args = {"check_same_thread": False} if PLATFORM_DATABASE_URL.startswith("sqlite") else {}
platform_engine = create_engine(PLATFORM_DATABASE_URL, connect_args=connect_args)
PlatformSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=platform_engine)
PlatformBase = declarative_base()


def get_platform_db():
    db = PlatformSessionLocal()
    try:
        yield db
    finally:
        db.close()
