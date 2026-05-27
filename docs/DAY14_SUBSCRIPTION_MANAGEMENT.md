# Day 14: SaaS Subscription Management & Access Control

## 1. Architecture

The platform database is the source of truth for SaaS billing. Tenant databases store gym operations, but tenant access is allowed only after the platform layer validates:

- `gyms.gym_status` is `Active`
- `subscriptions.subscription_status` is `Active`
- `subscriptions.subscription_expiry` is today or later
- owner/receptionist account status is `Active`

Every tenant API request passes through `tenant_middleware`. If the gym is expired, suspended, or deactivated, the middleware stops the request before tenant database switching and returns:

```json
{ "message": "Subscription Expired. Contact Administrator." }
```

This blocks owner login, receptionist login, dashboards, members, attendance, payments, reports, and all tenant APIs from one central rule.

## 2. Billing Lifecycle

1. Super Admin creates a gym tenant with a subscription.
2. Initial payment is stored in `subscription_payments`.
3. Billing event is stored in `billing_history`.
4. Tenant middleware allows API access while the subscription is active.
5. APScheduler runs daily and expires gyms past their expiry date.
6. Expired gyms are marked `Expired`, owner/receptionist accounts are blocked, and tenant APIs return HTTP 402.
7. Super Admin records renewal payment.
8. Subscription dates are extended, status returns to `Active`, and access is restored.

## 3. Tables

- `subscriptions`: current plan, expiry, next billing date, status
- `subscription_payments`: UPI/Cash/Card payment records and references
- `tenant_access_logs`: allowed/blocked tenant request audit log
- `billing_history`: renewals, status changes, failed/blocked lifecycle events

Statuses:

- Gym: `Active`, `Expired`, `Suspended`, `Deactivated`
- Subscription: `Active`, `Expired`, `Suspended`, `Cancelled`
- User: `Active`, `Blocked`, `Disabled`

## 4. Important Files

- Backend models: `backend/app/platform/models.py`
- Schema upgrade: `backend/app/platform/schema_upgrades.py`
- Subscription service: `backend/app/subscriptions/service.py`
- Subscription APIs: `backend/app/subscriptions/routes.py`
- Tenant middleware: `backend/app/middleware/tenant_middleware.py`
- Scheduler: `backend/app/services/scheduler_service.py`
- Admin UI: `frontend/src/admin/SubscriptionManagement.jsx`
- Tenant warning banner: `frontend/src/subscriptions/TenantSubscriptionBanner.jsx`

## 5. Install & Run

APScheduler is already present in `backend/requirements.txt`.

```powershell
cd backend
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

```powershell
cd frontend
npm install
npm run dev
```

Open:

- Super Admin subscriptions: `http://localhost:5173/admin/subscriptions`
- Backend docs: `http://localhost:8000/docs`

## 6. Testing Checklist

- Create a gym with an active expiry date.
- Login as owner and receptionist.
- Change gym status to `Expired` from Super Admin subscriptions.
- Try `/api/members`, `/api/payments`, `/api/attendance`, and dashboard APIs.
- Confirm HTTP 402 and `Subscription Expired. Contact Administrator.`
- Renew subscription with a future expiry date.
- Confirm owner/receptionist access works again.
- Set expiry date to yesterday and click `Run Expiry Check`.
- Confirm gym becomes `Expired`, accounts become blocked, and billing history has an expiry event.

## 7. Common Mistakes

- Checking subscriptions only on login: users with old tokens can still use APIs. Middleware must block every tenant request.
- Storing payment without billing history: finance teams lose the renewal timeline.
- Updating only `subscriptions`: `gyms.gym_status` and user statuses must also change.
- Letting tenants choose billing status: renewal and status APIs must be Super Admin only.
- Running analytics from tenant DBs: SaaS revenue belongs in `platform_db`.

## 8. Performance Notes

- Middleware queries only the platform gym/subscription by subdomain.
- Subscription payment and billing history tables are indexed by `gym_id`.
- Analytics aggregates from platform tables only.
- APScheduler runs one daily platform query and updates only expired active subscriptions.
