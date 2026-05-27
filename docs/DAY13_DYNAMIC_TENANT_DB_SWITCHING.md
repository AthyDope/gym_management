# Day 13: Dynamic Database Switching and Tenant Isolation

Day 13 adds the core SaaS engine: every tenant request is resolved to the correct gym database before business queries run.

## 1. Multi-Tenant Architecture Explanation

This platform uses separate database tenancy:

```text
platform_db
goldsgym_db
fitzone_db
ironhouse_db
```

`platform_db` stores SaaS control data:

- gyms
- owners
- subscriptions
- receptionists
- tenant database mapping
- tenant branding/configuration

Each tenant database stores only that gym's operational data:

- members
- attendance
- payments
- invoices
- reports

The request flow is:

1. Request arrives.
2. Backend detects tenant from JWT, `X-Tenant-Subdomain`, or subdomain host.
3. Backend checks platform database for tenant mapping.
4. Backend validates subscription status.
5. Backend attaches tenant context to `request.state`.
6. Existing route dependencies open the correct tenant DB session.
7. Session is closed safely after the request.

## 2. Database Manager Implementation

File:

```text
backend/app/database/database_manager.py
```

Responsibilities:

- create SQLAlchemy engines dynamically
- cache engines per `db_name`
- create tenant sessions
- rollback on errors
- close sessions safely
- reuse connections through SQLAlchemy pools

Main API:

```python
get_tenant_db_manager().get_session("goldsgym_db")
```

## 3. Tenant Middleware

File:

```text
backend/app/middleware/tenant_middleware.py
```

Responsibilities:

- detect subdomain
- validate tenant exists
- validate subscription
- prevent token/header tenant mismatch
- attach tenant context to request

Invalid tenant response:

```json
{ "detail": "Invalid Gym Portal" }
```

Expired tenant response:

```json
{ "detail": "Subscription Expired" }
```

## 4. Dynamic DB Switching Logic

File:

```text
backend/app/database/database.py
```

The existing `get_db()` dependency now checks:

1. `request.state.tenant`
2. JWT `db_name`
3. fallback `DATABASE_URL`

So existing routes like members, payments, and attendance automatically become tenant-aware because they already use:

```python
db: Session = Depends(get_db)
```

## 5. Subdomain Routing System

Tenant detection order:

1. JWT `subdomain`
2. `X-Tenant-Subdomain`
3. browser host, such as `goldsgym.yourapp.com`

Reserved subdomains:

```text
admin
api
www
localhost
```

Frontend detection:

```text
frontend/src/tenant/subdomain.js
frontend/src/tenant/TenantContext.jsx
```

## 6. Tenant-Aware JWT Setup

Tenant JWT contains:

```json
{
  "tenant_id": 1,
  "gym_id": 1,
  "subdomain": "goldsgym",
  "db_name": "goldsgym_db",
  "role": "GYM_OWNER",
  "permissions": "gym:*"
}
```

Security rule:

- If request header says `fitzone` but token says `goldsgym`, request is blocked.

## 7. Tenant Configuration System

Table:

```text
tenant_config
```

Stores:

- logo
- gym name
- invoice branding
- theme primary color
- theme accent color

Public config endpoint:

```text
GET /api/platform/tenants/{subdomain}/config
```

Frontend uses this to brand the tenant login and dashboard.

## 8. Auto DB Initialization

When super admin creates a gym:

1. Generate safe DB name.
2. Create PostgreSQL database.
3. Initialize tenant schema using SQLAlchemy metadata.
4. Create owner account in platform DB.
5. Create default receptionist account in platform DB.
6. Create tenant config record.

Provisioning file:

```text
backend/app/services/tenant_provisioning_service.py
```

## 9. Security Best Practices

Implemented:

- tenant lookup is server-side
- DB mapping is stored only in platform DB
- token/header mismatch is blocked
- subscription is checked before tenant data access
- engines are cached by DB name
- sessions rollback on errors
- tenant config is separate from tenant operational data

Production additions:

- encrypt database credentials
- run Alembic migrations per tenant
- add audit logging for tenant switches
- use HttpOnly cookies for refresh tokens
- add request rate limiting
- monitor pool usage per tenant

## 10. Performance Optimization

The database manager caches engines:

```text
goldsgym_db -> SQLAlchemy engine
fitzone_db -> SQLAlchemy engine
```

Why this matters:

- no new engine per request
- connection pooling is reused
- faster request handling
- less database connection churn

Tune with:

```env
TENANT_DB_POOL_SIZE=5
TENANT_DB_MAX_OVERFLOW=10
```

## 11. Testing Checklist

Create two gyms:

```text
goldsgym
fitzone
```

Then test:

- Golds Gym owner can add Golds Gym members.
- Fitzone owner cannot see Golds Gym members.
- Token with `goldsgym` plus header `fitzone` returns `403`.
- Expired gym returns `Subscription Expired`.
- Invalid subdomain returns `Invalid Gym Portal`.
- Receptionist can access members/payments/attendance only.
- Gym owner can manage receptionists.
- Super admin can access platform dashboard only.

## Common Mistakes and Fixes

Mistake: creating a SQLAlchemy engine on every request.
Fix: cache engines by tenant DB name.

Mistake: trusting a frontend-provided gym ID.
Fix: derive tenant from signed JWT and platform DB.

Mistake: mixing platform and tenant data.
Fix: platform DB stores SaaS control data; tenant DB stores gym operations.

Mistake: letting expired tenants hit operational routes.
Fix: tenant middleware blocks expired tenants before route logic.

Mistake: not closing sessions.
Fix: `get_db()` and tenant manager close sessions in `finally`.

