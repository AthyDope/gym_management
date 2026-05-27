# Day 12: Multi-Tenant Authentication and RBAC

Day 12 adds production-style authentication foundations for the SaaS platform.

## 1. Authentication Architecture

There are three roles:

- `SUPER_ADMIN`: owns the SaaS platform.
- `GYM_OWNER`: owns one gym tenant.
- `RECEPTIONIST`: works inside one gym tenant.

Authentication now has two token types:

- Access token: short-lived JWT used on API requests.
- Refresh token: longer-lived random token stored in `platform_db.refresh_tokens`.

JWT payload for gym users includes:

```json
{
  "sub": "12",
  "role": "GYM_OWNER",
  "email": "owner@goldsgym.com",
  "gym_id": 1,
  "subdomain": "goldsgym",
  "db_name": "goldsgym_db"
}
```

That `db_name` is what prevents cross-gym access.

## 2. JWT Setup

Installed backend packages:

```text
python-jose==3.5.0
passlib[bcrypt]==1.7.4
bcrypt==4.1.3
```

Auth implementation:

```text
backend/app/auth/security.py
```

Important functions:

- `hash_password`
- `verify_password`
- `create_access_token`
- `create_refresh_token`
- `decode_access_token`
- `require_roles`
- `require_super_admin`
- `require_tenant_user`

## 3. Role-Based Access Control

FastAPI routes use dependency injection:

```python
current_user: AuthContext = Depends(require_roles("GYM_OWNER"))
```

Examples:

- Super admin APIs require `SUPER_ADMIN`.
- Receptionist management requires `GYM_OWNER`.
- Gym data APIs use the tenant token to select the correct database.

## 4. Tenant Isolation Logic

Tenant DB selection is centralized in:

```text
backend/app/database/database.py
```

Existing gym APIs already use `get_db`. Day 12 makes `get_db` inspect the JWT:

1. Read `Authorization: Bearer <token>`.
2. Decode token.
3. If role is `GYM_OWNER` or `RECEPTIONIST`, read `db_name`.
4. Create/reuse SQLAlchemy session for that tenant DB.
5. Query only that database.

This means:

```text
goldsgym token -> goldsgym_db
fitzone token -> fitzone_db
```

## 5. Subdomain Authentication

Tenant login requires:

```json
{
  "subdomain": "goldsgym",
  "email": "owner@goldsgym.com",
  "password": "owner123"
}
```

Backend validates:

- gym exists
- gym subscription is active
- user belongs to that gym
- account status is active

Endpoints:

```text
POST /api/platform/auth/login
POST /api/platform/auth/gym-owner/login
POST /api/platform/auth/receptionist/login
POST /api/platform/auth/refresh
POST /api/platform/auth/logout
POST /api/platform/auth/forgot-password
```

## 6. Protected Route Setup

Frontend route guards:

```text
frontend/src/admin/ProtectedAdminRoute.jsx
frontend/src/auth/ProtectedRoleRoute.jsx
```

Routes:

```text
/admin/login
/admin
/login
/receptionist/login
/forgot-password
/unauthorized
```

## 7. Frontend Auth Flow

Auth state lives in:

```text
frontend/src/context/AuthContext.jsx
```

It handles:

- session persistence
- token storage
- refresh token rotation
- logout
- role access checks

Main app API requests attach:

```text
Authorization: Bearer <access_token>
X-Tenant-Subdomain: <subdomain>
```

## 8. Receptionist Management

Gym owners can manage receptionist accounts:

Backend:

```text
GET /api/platform/receptionists
POST /api/platform/receptionists
PATCH /api/platform/receptionists/{id}/status
POST /api/platform/receptionists/{id}/reset-password
```

Frontend:

```text
frontend/src/gym/ReceptionistManagement.jsx
```

Receptionists cannot access this page.

## 9. Session Management

Access tokens expire quickly.

Refresh tokens:

- are random secrets
- are hashed in the database
- can be revoked
- rotate when refreshed

Frontend refreshes before expiry. If refresh fails, the user is logged out locally.

## 10. Security Best Practices

Implemented:

- bcrypt password hashing
- JWT validation
- short access token lifetime
- refresh-token storage and revocation
- role dependencies
- tenant DB routing from server-validated token
- account status checks
- subscription guard
- generic forgot-password response

Production next steps:

- send reset emails with one-time links
- add rate limiting per IP and email
- use secure HttpOnly cookies for refresh tokens
- add audit logs for login and admin actions
- run Alembic migrations instead of `create_all`
- add CSRF protection if cookie auth is used

## 11. Common Mistakes and Fixes

Mistake: trusting a frontend gym ID.
Fix: tenant DB comes from the signed JWT, not a request body field.

Mistake: using long-lived access tokens.
Fix: short access tokens plus refresh tokens.

Mistake: storing refresh tokens directly.
Fix: store only a SHA-256 hash.

Mistake: letting receptionists manage staff.
Fix: receptionist routes are blocked with `require_roles("GYM_OWNER")`.

Mistake: forgetting subscription checks.
Fix: middleware blocks expired/deactivated tenants.

