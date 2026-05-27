# Day 11 SaaS Foundation: Multi-Tenant GymFlow

This document explains the SaaS conversion added in Day 11.

## 1. SaaS Architecture Explanation

Multi-tenant SaaS means one software platform serves many customers. In this project, each customer is a gym.

There are two data layers:

- Platform database: stores SaaS business data owned by you, the super admin.
- Tenant databases: one database per gym, storing only that gym's members, payments, attendance, invoices, and reports.

Example tenant databases:

```text
platform_db
goldsgym_db
fitzone_db
ironhouse_db
```

Why separate databases:

- Stronger data isolation.
- Easier backups per gym.
- Easier enterprise migration later.
- A bug in one tenant connection is less likely to expose another tenant's data.

Tradeoff:

- More operational complexity.
- Migrations must run across many tenant databases.
- You need tenant provisioning and tenant lookup logic.

## 2. Updated Folder Structure

Backend additions:

```text
backend/app/
  auth/
    security.py
  middleware/
    subscription_guard.py
  platform/
    database.py
    models.py
    routes.py
    schemas.py
  services/
    tenant_provisioning_service.py
```

Frontend additions:

```text
frontend/src/
  admin/
    AdminDashboard.jsx
    AdminLayout.jsx
    AdminLogin.jsx
    GymManagement.jsx
    ProtectedAdminRoute.jsx
  services/
    platformApi.js
```

## 3. PostgreSQL Setup

Install PostgreSQL, then create the platform database:

```sql
CREATE DATABASE platform_db;
CREATE DATABASE gymflow_db;
```

Set environment variables in `backend/.env`:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/gymflow_db
PLATFORM_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/platform_db
SECRET_KEY=change-this-in-production
JWT_SECRET_KEY=change-this-jwt-secret-in-production
CORS_ORIGINS=http://localhost:5173
```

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

Open:

```text
http://localhost:5173/admin/login
```

Default super admin:

```text
Email: admin@gymflow.com
Password: admin123
```

Change this before production.

## 4. Platform Database Schema

The SaaS platform schema lives in:

```text
backend/app/platform/models.py
```

Tables:

- `super_admins`
- `gyms`
- `gym_owners`
- `subscriptions`
- `platform_revenue`
- `receptionist_accounts`

Important note: owner and receptionist passwords are stored in the database column named `password`, but the value is a secure PBKDF2 hash, not plain text.

## 5. Super Admin Authentication

Auth files:

```text
backend/app/auth/security.py
backend/app/platform/routes.py
frontend/src/admin/AdminLogin.jsx
frontend/src/admin/ProtectedAdminRoute.jsx
```

JWT flow:

1. Super admin submits email and password.
2. Backend verifies hashed password.
3. Backend returns JWT.
4. Frontend stores token in `localStorage`.
5. `platformApi.js` sends `Authorization: Bearer <token>`.
6. Protected backend routes call `require_super_admin`.

Security basics:

- Never store plain passwords.
- Use HTTPS in production.
- Rotate `JWT_SECRET_KEY`.
- Replace the default super admin password.
- Use shorter token expiry for production.

## 6. Dynamic Database Creation Logic

Tenant provisioning lives in:

```text
backend/app/services/tenant_provisioning_service.py
```

When a gym is created:

1. Generate safe database name from gym name.
2. Connect to PostgreSQL admin database.
3. Create the tenant database if missing.
4. Initialize the tenant schema using SQLAlchemy metadata.
5. Save the mapping in `platform_db.gyms`.

Example:

```text
Golds Gym -> golds_gym_db
```

## 7. Gym Onboarding System

API:

```text
POST /api/platform/gyms
```

Frontend:

```text
frontend/src/admin/GymManagement.jsx
```

The onboarding flow creates:

- gym record
- owner account
- subscription
- revenue transaction
- default receptionist account
- tenant database

Default receptionist:

```text
reception@<subdomain>.local
welcome123
```

Change this production behavior before selling the product.

## 8. Subscription Management

Super admin can:

- activate gym
- deactivate gym
- mark gym expired
- renew subscription through API

Subscription guard:

```text
backend/app/middleware/subscription_guard.py
```

If a tenant request includes:

```text
X-Tenant-Subdomain: golds-gym
```

and the gym is expired or deactivated, the API returns:

```text
Subscription Expired. Contact Administrator.
```

## 9. Platform Analytics Dashboard

APIs:

```text
GET /api/platform/analytics/summary
GET /api/platform/analytics/revenue
GET /api/platform/analytics/gym-growth
```

Frontend:

```text
frontend/src/admin/AdminDashboard.jsx
```

Shows:

- total gyms
- active gyms
- expired gyms
- monthly platform revenue
- platform members placeholder
- revenue chart
- gym growth chart

## 10. Role-Based Access System

Roles:

```text
SUPER_ADMIN
GYM_OWNER
RECEPTIONIST
```

Implemented now:

- `SUPER_ADMIN` backend guard
- protected `/admin` frontend route

Next production step:

- add gym owner login endpoint
- add receptionist login endpoint
- issue JWT with `gym_id`, `subdomain`, `db_name`, and role
- resolve tenant DB session from JWT
- enforce permission checks per route

## 11. Common Mistakes and Fixes

Mistake: using one shared database for every gym.
Fix: keep `platform_db` separate and provision one tenant DB per gym.

Mistake: storing tenant DB name only on the frontend.
Fix: store tenant mapping in `platform_db.gyms` and resolve it server-side.

Mistake: trusting subdomain from frontend blindly.
Fix: validate subdomain against platform database and subscription status.

Mistake: saving plain passwords.
Fix: use `hash_password()` and `verify_password()`.

Mistake: forgetting tenant migrations.
Fix: build a migration runner that loops through all active tenant databases.

Mistake: deleting tenant databases immediately.
Fix: soft-delete gyms first, keep backups, and add a retention policy.

