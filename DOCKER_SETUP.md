# 🐳 Running the Project with Docker

This project is now configured to run completely in Docker with a single command.

## Prerequisites

Make sure you have installed:
- **Docker** - [Download Docker Desktop](https://www.docker.com/products/docker-desktop)
- **Docker Compose** - Comes bundled with Docker Desktop

## Quick Start

From the project root directory, run:

```bash
docker-compose up
```

This will:
- ✅ Build the backend FastAPI server (port 8000)
- ✅ Build the frontend React/Vite app (port 5173)
- ✅ Set up the SQLite database
- ✅ Set up file volumes for uploads and backups
- ✅ Enable hot-reload for development

## Accessing the Application

Once everything is running:

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

## Common Docker Commands

```bash
# Start all services
docker-compose up

# Start in background (detached mode)
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs

# View logs for a specific service
docker-compose logs backend    # or frontend

# Rebuild images (after dependency changes)
docker-compose up --build

# Clean up everything (including volumes)
docker-compose down -v
```

## Development Features

- **Hot Reload**: Both backend and frontend support hot-reload. Changes to your code are reflected immediately without restarting containers.
- **Volumes**: Your source code is mounted as a volume, so changes on your machine are instantly synced to the container.
- **Database Persistence**: SQLite database and uploads/backups are persisted in volumes.

## Troubleshooting

**Issue**: Port 8000 or 5173 already in use
- **Solution**: Stop any existing local servers or change ports in docker-compose.yml

**Issue**: Database file not found
- **Solution**: Run `docker-compose down -v` and `docker-compose up` again to reset

**Issue**: Changes not reflecting
- **Solution**: Make sure you're running in development mode with `--reload` flag (which is the default in docker-compose.yml)

## Switching Back to Local Development

If you want to run without Docker:

```bash
# Terminal 1: Backend
cd backend
$env:PYTHONPATH="C:\gym_management\backend"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2: Frontend
cd frontend
npm run dev
```

## Architecture

```
┌─────────────────────────────────────────────┐
│         Docker Network: gym-network         │
├─────────────────────────────────────────────┤
│                                             │
│  Frontend (Node.js/Vite)   Backend (Python) │
│  Port: 5173                 Port: 8000      │
│  ├─ React App               ├─ FastAPI      │
│  └─ Vite Dev Server         ├─ SQLite DB    │
│                             └─ APScheduler  │
│                                             │
│  Shared Volumes:                            │
│  ├─ gymflow.db (database)                   │
│  ├─ uploads/ (member photos)                │
│  └─ backups/ (automated backups)            │
│                                             │
└─────────────────────────────────────────────┘
```
