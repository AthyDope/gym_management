@echo off
REM Gym Management System - Docker Startup Script for Windows

echo.
echo ╔════════════════════════════════════════════════════════╗
echo ║     GYM MANAGEMENT SYSTEM - Docker Startup             ║
echo ╚════════════════════════════════════════════════════════╝
echo.

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed or not in PATH
    echo Please install Docker Desktop from: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

echo ✅ Docker found
echo ✅ Starting services...
echo.

REM Start Docker Compose
docker-compose up

pause
