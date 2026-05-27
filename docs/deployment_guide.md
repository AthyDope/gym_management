# GymFlow Deployment Guide 🚀

This guide covers everything you need to deploy GymFlow to production environments. 
It uses **Vercel** for the frontend, **Render** for the backend, and **Supabase/Neon** for the PostgreSQL database.

---

## Step 1: Initializing Git and GitHub

Before deploying, your code needs to be version-controlled and pushed to GitHub.

### Why Git?
Git keeps a history of your code changes. GitHub is a platform to store this history in the cloud so hosting providers (like Vercel and Render) can access it and build your app.

### Commands to Run

1. **Initialize Git** (run in the root `gym-management-system` folder):
   ```bash
   git init
   ```
2. **Add a `.gitignore` file**:
   Ensure you don't commit virtual environments or secret files. Create a `.gitignore` at the root with:
   ```text
   node_modules/
   venv/
   __pycache__/
   .env
   gymflow.db
   uploads/
   ```
3. **Commit your code**:
   ```bash
   git add .
   git commit -m "Initial production commit"
   ```
4. **Push to GitHub**:
   - Go to github.com and create a new repository called `gymflow`.
   - Run the commands provided by GitHub:
     ```bash
     git branch -M main
     git remote add origin https://github.com/yourusername/gymflow.git
     git push -u origin main
     ```

---

## Step 2: Database Setup (Supabase / Neon)

In production, you cannot use SQLite (the local database). You need a managed PostgreSQL database.

1. Go to [Supabase](https://supabase.com/) or [Neon](https://neon.tech/) and create a free project.
2. Navigate to the **Database Settings** page and copy your **Connection String**.
3. It should look like this:
   `postgresql://username:password@host:port/dbname`

---

## Step 3: Backend Deployment (Render)

Render is an excellent platform for hosting FastAPI backends.

1. Go to [Render](https://render.com/) and click **New -> Web Service**.
2. Connect your GitHub account and select your `gymflow` repository.
3. Configure the service:
   - **Root Directory**: `backend`
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Add **Environment Variables**:
   - `PYTHON_VERSION`: `3.10.0`
   - `DATABASE_URL`: *(Paste your Supabase/Neon connection string here)*
   - `SECRET_KEY`: *(Generate a random string, e.g., `my-super-secret-key-12345`)*
   - `CORS_ORIGINS`: *(Leave blank for now, we will update this after Vercel deployment)*
   - `UPLOAD_PATH`: `uploads`
5. Click **Create Web Service**. 
6. Once deployed, Render will give you a URL (e.g., `https://gymflow-api.onrender.com`). Copy this!

> **Database Migrations:** Once deployed, you need to initialize your production database schema.
> Go to the "Shell" tab on your Render dashboard and run:
> `alembic upgrade head`

---

## Step 4: Frontend Deployment (Vercel)

Vercel is the easiest way to deploy React (Vite) apps.

1. Go to [Vercel](https://vercel.com/) and click **Add New -> Project**.
2. Import your `gymflow` GitHub repository.
3. Configure the project:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variables**:
   - `VITE_API_URL`: *(Paste your Render backend URL here, e.g., `https://gymflow-api.onrender.com`)*
5. Click **Deploy**.
6. Once deployed, Vercel gives you a frontend URL (e.g., `https://gymflow-app.vercel.app`).

### Final Step: Update CORS!
Go back to your Render dashboard, edit the `CORS_ORIGINS` environment variable, and add your Vercel URL:
`CORS_ORIGINS=https://gymflow-app.vercel.app`
Restart your Render service.

---

## Common Deployment Mistakes

1. **CORS Errors**: If the frontend cannot talk to the backend, ensure your `CORS_ORIGINS` on Render exactly matches your Vercel URL (no trailing slash).
2. **Missing `.env` Variables**: Ensure you added `VITE_API_URL` to Vercel and `DATABASE_URL` to Render.
3. **Alembic Errors**: If you get "Relation does not exist" in production, you forgot to run `alembic upgrade head` in the Render shell.
4. **File Uploads**: In a serverless environment, local `uploads/` directories get wiped on restart. For true production, integrate AWS S3 or Supabase Storage for files.
