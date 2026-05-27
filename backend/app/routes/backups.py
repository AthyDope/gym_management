from fastapi import APIRouter, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
import os

from app.services.backup_service import create_backup, list_backups, BACKUP_DIR

router = APIRouter(prefix="/api/backups", tags=["backups"])

@router.post("/create")
def trigger_backup():
    """
    Manually triggers a database backup.
    """
    try:
        backup_path = create_backup()
        return {"status": "success", "message": "Backup created successfully", "path": backup_path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Backup failed: {str(e)}")

@router.get("/")
def get_backups():
    """
    Returns a list of available backups.
    """
    return list_backups()

@router.get("/download/{filename}")
def download_backup(filename: str):
    """
    Downloads a specific backup file.
    """
    file_path = os.path.join(BACKUP_DIR, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Backup file not found")
        
    return FileResponse(
        path=file_path,
        media_type="application/octet-stream",
        filename=filename
    )
