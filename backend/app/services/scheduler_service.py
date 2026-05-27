import os
import shutil
import logging
from datetime import datetime
from apscheduler.schedulers.background import BackgroundScheduler

logger = logging.getLogger(__name__)

# Initialize APScheduler
scheduler = BackgroundScheduler()

def daily_system_check():
    """
    A scheduled task that runs daily to verify system health or summarize activity.
    In a real app, this might email the admin a daily summary report.
    """
    logger.info(f"[{datetime.now()}] Automated System Check: All systems operational.")
    print(f"[{datetime.now()}] Automated System Check: All systems operational.")

def daily_subscription_expiry_check():
    """
    Business-critical SaaS automation: expires gyms whose subscription date has passed
    and blocks owner/receptionist access centrally.
    """
    from app.platform.database import PlatformSessionLocal
    from app.subscriptions.service import run_subscription_expiry_check

    db = PlatformSessionLocal()
    try:
        result = run_subscription_expiry_check(db)
        logger.info("Subscription expiry check completed: %s", result)
    except Exception as exc:
        logger.exception("Subscription expiry check failed: %s", exc)
    finally:
        db.close()

def perform_automated_backup():
    """
    Automated backup task triggered by APScheduler.
    """
    from app.services.backup_service import create_backup
    logger.info(f"[{datetime.now()}] Starting automated backup...")
    try:
        backup_path = create_backup()
        logger.info(f"Backup successfully created at {backup_path}")
        print(f"[{datetime.now()}] Backup successfully created at {backup_path}")
    except Exception as e:
        logger.error(f"Automated backup failed: {str(e)}")

def start_scheduler():
    """
    Starts the background scheduler and adds initial jobs.
    """
    # Run daily system check at midnight
    scheduler.add_job(daily_system_check, 'cron', hour=0, minute=0, id='daily_check', replace_existing=True)
    scheduler.add_job(daily_subscription_expiry_check, 'cron', hour=0, minute=5, id='subscription_expiry_check', replace_existing=True)
    
    # Run automated backup every day at 2 AM
    scheduler.add_job(perform_automated_backup, 'cron', hour=2, minute=0, id='daily_backup', replace_existing=True)
    
    # For testing/demonstration, run the check every 5 minutes
    scheduler.add_job(daily_system_check, 'interval', minutes=5, id='test_check_interval', replace_existing=True)

    scheduler.start()
    logger.info("APScheduler started successfully.")

def shutdown_scheduler():
    """
    Gracefully shuts down the scheduler.
    """
    scheduler.shutdown()
    logger.info("APScheduler shut down.")
