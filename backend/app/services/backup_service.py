import os
import shutil
from datetime import datetime

BACKUP_DIR = "backups"

def create_backup() -> str:
    """
    Creates a backup of the local SQLite database.
    If using PostgreSQL, this would wrap pg_dump instead.
    For this implementation, we copy the SQLite database file to the backups folder.
    """
    if not os.path.exists(BACKUP_DIR):
        os.makedirs(BACKUP_DIR)
        
    db_file = "gymflow.db"
    
    if not os.path.exists(db_file):
        raise FileNotFoundError(f"Database file {db_file} not found.")
        
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"gymflow_backup_{timestamp}.db"
    backup_path = os.path.join(BACKUP_DIR, backup_filename)
    
    shutil.copy2(db_file, backup_path)
    return backup_path

def list_backups() -> list:
    """
    Returns a list of all available backups in the backups directory.
    """
    if not os.path.exists(BACKUP_DIR):
        return []
        
    backups = []
    for f in os.listdir(BACKUP_DIR):
        if f.endswith(".db"):
            path = os.path.join(BACKUP_DIR, f)
            size = os.path.getsize(path)
            created_at = os.path.getctime(path)
            backups.append({
                "filename": f,
                "size_bytes": size,
                "created_at": datetime.fromtimestamp(created_at).isoformat()
            })
            
    # Sort newest first
    backups.sort(key=lambda x: x["created_at"], reverse=True)
    return backups
