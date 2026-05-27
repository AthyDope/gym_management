# GymFlow Setup Guide

This guide explains how to run the GymFlow gym management project on your local machine.

## Project Structure

```text
gym_management/
  backend/          FastAPI backend
  frontend/         React + Vite frontend
  docker-compose.yml
  .env.example
  start.ps1
  start.bat
```

## Requirements

Install these before starting:

- Docker Desktop, for the recommended Docker setup
- Node.js 18 or newer, for manual frontend setup
- Python 3.10 or newer, for manual backend setup
- Git, if you are cloning the project from a repository

## Option 1: Run With Docker

Docker is the easiest way to run the full project because it starts both backend and frontend together.

### 1. Open the Project Folder

```powershell
cd C:\gym_management
```

### 2. Create Environment File

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

The default values are enough for local development.

### 3. Start Docker Desktop

Open Docker Desktop and wait until it says Docker is running.

### 4. Build and Start the Project

```powershell
docker-compose up --build
```

This starts:

- Backend API: `http://localhost:8000`
- Frontend app: `http://localhost:5173`

### 5. Open the App

Open this URL in your browser:

```text
http://localhost:5173
```

### 6. Stop the Project

Press `Ctrl + C` in the terminal, then run:

```powershell
docker-compose down
```

## Option 2: Run Without Docker

Use this method if you want to run backend and frontend directly on your machine.

## Backend Setup

### 1. Open the Backend Folder

```powershell
cd C:\gym_management\backend
```

### 2. Create a Python Virtual Environment

```powershell
python -m venv venv
```

### 3. Activate the Virtual Environment

PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Command Prompt:

```cmd
venv\Scripts\activate.bat
```

If PowerShell blocks activation, run this command once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Then activate the environment again.

### 4. Install Backend Dependencies

```powershell
pip install -r requirements.txt
```

### 5. Create Backend Environment File

```powershell
Copy-Item .env.example .env
```

For local development, the default SQLite database setting is:

```text
DATABASE_URL=sqlite:///./gymflow.db
```

### 6. Run Database Migrations

```powershell
alembic upgrade head
```

### 7. Start the Backend Server

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Backend runs at:

```text
http://localhost:8000
```

API docs are available at:

```text
http://localhost:8000/docs
```

Keep this terminal open while using the app.

## Frontend Setup

Open a second terminal for the frontend.

### 1. Open the Frontend Folder

```powershell
cd C:\gym_management\frontend
```

### 2. Install Frontend Dependencies

```powershell
npm install
```

### 3. Create Frontend Environment File

```powershell
Copy-Item .env.example .env
```

Make sure the frontend API URL points to the backend:

```text
VITE_API_URL=http://localhost:8000/api
```

### 4. Start the Frontend Server

```powershell
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

## Useful Commands

Run these from `C:\gym_management`.

### Docker Commands

```powershell
docker-compose up
docker-compose up --build
docker-compose up -d
docker-compose logs -f
docker-compose down
```

### NPM Helper Commands

```powershell
npm run dev
npm run dev:detached
npm run stop
npm run build
npm run rebuild
npm run logs
npm run logs:backend
npm run logs:frontend
```

### Manual Local Commands

Start backend:

```powershell
cd C:\gym_management\backend
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Start frontend:

```powershell
cd C:\gym_management\frontend
npm run dev
```

## Windows Quick Start Scripts

From `C:\gym_management`, you can also use:

PowerShell:

```powershell
.\start.ps1
```

Command Prompt:

```cmd
start.bat
```

These scripts start the Docker Compose setup.

## Troubleshooting

### Port Already in Use

If port `8000` or `5173` is already in use, stop the running process or change the port in `docker-compose.yml`.

### Docker Is Not Running

Start Docker Desktop first, then run:

```powershell
docker-compose up --build
```

### Python Package Install Fails

Upgrade pip and try again:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### Frontend Cannot Connect to Backend

Check these:

- Backend is running on `http://localhost:8000`
- `frontend\.env` contains `VITE_API_URL=http://localhost:8000/api`
- After changing `.env`, restart `npm run dev`

### Reset Docker Containers

This stops containers and removes volumes:

```powershell
docker-compose down -v
docker-compose up --build
```

## Final Check

When everything is running:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`

