# GymFlow - Premium Gym Management SaaS 🚀

GymFlow is a fully-featured, production-ready enterprise gym management platform built to handle everything from member renewals to payment invoices and daily QR-code attendance.

## 🌟 Key Features

- **Member Management**: Track members, contact details, and calculate dynamic expiry dates.
- **Subscription Tracking**: Filter active, expiring soon, and expired members effortlessly.
- **Financial Dashboard**: Generate, record, and export professional PDF invoices.
- **Access Control**: Dynamic QR Code generation for seamless check-ins.
- **Advanced Analytics**: Interactive Recharts data visualization for revenue, retention, and sign-ups.
- **Data Export**: One-click Excel generation for member lists, payment logs, and attendance history.
- **Premium SaaS UI**: Responsive dashboard built with Tailwind CSS and Framer Motion.

## 🛠️ Technology Stack

- **Frontend**: React.js, Tailwind CSS, Framer Motion, Recharts
- **Backend**: FastAPI (Python), SQLAlchemy, Alembic (Migrations)
- **Database**: PostgreSQL (Production) / SQLite (Local)
- **Deployment**: Vercel (Frontend), Render (Backend), Supabase (Database)

## � Docker Setup (Recommended for Development)

Run the entire application with a single command:

```bash
docker-compose up
```

This starts:
- ✅ Backend FastAPI server (http://localhost:8000)
- ✅ Frontend React app (http://localhost:5173)
- ✅ SQLite Database with persistent volumes
- ✅ Hot-reload enabled for development

**Requirements**: [Docker Desktop](https://www.docker.com/products/docker-desktop)

For detailed Docker instructions, see [DOCKER_SETUP.md](./DOCKER_SETUP.md)

On Windows, you can also run:
```bash
# PowerShell
.\start.ps1

# Command Prompt
start.bat
```

## �📸 Screenshots
*(Create a `screenshots/` folder and place your images here, then uncomment below)*
<!--
![Dashboard](./screenshots/dashboard.png)
![Member Management](./screenshots/members.png)
-->

## 🚀 Installation Guide

### Prerequisites
- Node.js v18+
- Python 3.10+
- PostgreSQL (optional for local testing)

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/gymflow.git
cd gymflow
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# Mac/Linux: source venv/bin/activate

pip install -r requirements.txt

# Create .env file from .env.example
cp .env.example .env

# Run database migrations
alembic upgrade head

# Start server
uvicorn app.main:app --reload
```

### 3. Frontend Setup
```bash
cd frontend
npm install

# Create .env file from .env.example
cp .env.example .env

npm run dev
```

## 📖 Deployment

Please see the `docs/deployment_guide.md` for full instructions on deploying this system to Vercel, Render, and Supabase.

## 🛡️ License
This project is licensed under the MIT License.
