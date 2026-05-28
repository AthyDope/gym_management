from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.routes import dashboard, members, payments, attendance, reports, backups, notifications
from app.database.database import engine, Base
from app.platform.database import platform_engine, PlatformBase
from app.platform.routes import router as platform_router, seed_default_super_admin
from app.subscriptions.routes import router as subscriptions_router
from app.branding.routes import router as branding_router
from app.crm.routes import router as crm_router
from app.crm.conversion.routes import router as conversion_router
from app.crm.intelligence.routes import router as intelligence_router
from app.crm.exports.routes import router as crm_exports_router
from app.crm.reports.routes import router as crm_reports_router
from app.attendance.routes.trial_attendance import router as trial_attendance_router
from app.platform.database import PlatformSessionLocal
from app.platform.schema_upgrades import apply_day12_platform_upgrades, apply_day13_platform_upgrades, apply_day14_subscription_upgrades, apply_day15_branding_upgrades
from app.finance.schema_upgrades import apply_currency_schema_upgrades
from app.middleware.tenant_middleware import tenant_middleware
from contextlib import asynccontextmanager
from app.services.scheduler_service import start_scheduler, shutdown_scheduler
from app.services.platform_service import ExpiredTenantError, InvalidTenantDatabaseError, InvalidTenantError
from app.utils.exception_handlers import expired_tenant_handler, invalid_tenant_database_handler, invalid_tenant_handler

# Create all database tables (For production, use Alembic for migrations)
Base.metadata.create_all(bind=engine)
PlatformBase.metadata.create_all(bind=platform_engine)
apply_day12_platform_upgrades()
apply_day13_platform_upgrades()
apply_day14_subscription_upgrades()
apply_day15_branding_upgrades()
apply_currency_schema_upgrades()

platform_seed_db = PlatformSessionLocal()
try:
    seed_default_super_admin(platform_seed_db)
finally:
    platform_seed_db.close()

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
app.add_exception_handler(InvalidTenantError, invalid_tenant_handler)
app.add_exception_handler(ExpiredTenantError, expired_tenant_handler)
app.add_exception_handler(InvalidTenantDatabaseError, invalid_tenant_database_handler)

# Get CORS origins from environment
cors_origins_str = os.getenv("CORS_ORIGINS", "http://localhost:5173")
origins = [origin.strip() for origin in cors_origins_str.split(",") if origin.strip()]
cors_origin_regex = os.getenv("CORS_ORIGIN_REGEX")

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.middleware("http")(tenant_middleware)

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
app.include_router(notifications.router)
app.include_router(platform_router)
app.include_router(subscriptions_router)
app.include_router(branding_router)
app.include_router(crm_router)
app.include_router(conversion_router)
app.include_router(intelligence_router)
app.include_router(crm_exports_router)
app.include_router(crm_reports_router)
app.include_router(trial_attendance_router)

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "version": "1.0.0"}
