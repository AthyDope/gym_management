from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.routes import dashboard, members, payments, attendance, reports, backups
from app.database.database import engine, Base
from contextlib import asynccontextmanager
from app.services.scheduler_service import start_scheduler, shutdown_scheduler

# Create all database tables (For production, use Alembic for migrations)
Base.metadata.create_all(bind=engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup event: initialize scheduler
    start_scheduler()
    yield
    # Shutdown event: shut down scheduler
    shutdown_scheduler()

import os
import logging

# Configure standard logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("gymflow.main")

app = FastAPI(title="GymFlow API", version="1.0.0", lifespan=lifespan)

# Get CORS origins from environment
cors_origins_str = os.getenv("CORS_ORIGINS", "http://localhost:5173")
origins = [origin.strip() for origin in cors_origins_str.split(",") if origin.strip()]

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

upload_path = os.getenv("UPLOAD_PATH", "uploads")
if not os.path.exists(upload_path):
    os.makedirs(upload_path)
app.mount("/uploads", StaticFiles(directory=upload_path), name="uploads")

# NOTE: Each router already defines its own /api/... prefix internally.
# dashboard router does NOT define its own prefix, so we add it here.
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])

# These routers define their own full prefix internally (/api/members, etc.)
app.include_router(members.router)
app.include_router(payments.router)
app.include_router(attendance.router)
app.include_router(reports.router)
app.include_router(backups.router)

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "version": "1.0.0"}
