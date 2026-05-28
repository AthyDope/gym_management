# Day 18 - Trial Conversion CRM System

## 1. CRM Conversion Architecture

A trial conversion system turns a lead into a paying customer without forcing staff to re-enter data. The trial record is the lead. The member record is the paid customer. The conversion log is the audit trail that proves who converted the lead, when, and how much revenue came from it.

Trial-to-paid lifecycle:

1. Trial lead is created.
2. Lead attends gym using trial attendance.
3. Trial becomes expiring soon or expired.
4. Receptionist opens the trial profile.
5. Receptionist clicks `Enroll Member`.
6. System prefills name, phone, age, and gender.
7. Receptionist chooses plan, duration, payment method, and amount.
8. Backend creates member, payment, invoice, transaction, and conversion log.
9. Trial QR is disabled and trial status becomes `Enrolled`.
10. Owner analytics update automatically.

Enterprise CRM rule: conversion must be transactional. Either all records are created together, or none of them should be considered complete.

## 2. Conversion Database Schema

Implemented in `backend/app/models/models.py`.

```sql
CREATE TABLE conversion_logs (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    trial_member_id INTEGER NOT NULL REFERENCES trial_members(id),
    member_id INTEGER NOT NULL REFERENCES members(id),
    converted_by VARCHAR(150),
    conversion_date DATE NOT NULL,
    membership_plan VARCHAR(100) NOT NULL,
    revenue_generated DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_conversion_trial_once UNIQUE (tenant_id, trial_member_id)
);

CREATE INDEX ix_conversion_logs_tenant_id ON conversion_logs(tenant_id);
CREATE INDEX ix_conversion_logs_trial_member_id ON conversion_logs(trial_member_id);
CREATE INDEX ix_conversion_logs_member_id ON conversion_logs(member_id);
CREATE INDEX ix_conversion_logs_converted_by ON conversion_logs(converted_by);
CREATE INDEX ix_conversion_logs_conversion_date ON conversion_logs(conversion_date);

CREATE TABLE lead_conversion_analytics (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL UNIQUE,
    total_trials INTEGER NOT NULL DEFAULT 0,
    total_converted INTEGER NOT NULL DEFAULT 0,
    conversion_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    best_lead_source VARCHAR(40),
    monthly_conversion_growth DOUBLE PRECISION NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

`conversion_logs` is the source of truth. `lead_conversion_analytics` is a cached BI snapshot for fast dashboards.

## 3. Enroll Member Workflow

Backend files:

- `backend/app/crm/conversion/service.py`
- `backend/app/crm/conversion/routes.py`
- `backend/app/crm/analytics/service.py`
- `backend/app/crm/pipeline/service.py`

Frontend files:

- `frontend/src/crm/pages/TrialConversionDashboard.jsx`
- `frontend/src/crm/trial-members/TrialMembers.jsx`
- `frontend/src/services/api.js`

Installations:

```bash
# No new packages are required for Day 18.
# Existing stack already includes FastAPI, SQLAlchemy, React, Framer Motion, and Recharts.
```

Conversion creates:

- `members` row
- optional `payments` row when revenue is greater than 0
- `invoices` row
- `transactions` row
- `conversion_logs` row
- refreshed `lead_conversion_analytics` snapshot

It also updates the trial:

- `status = Enrolled`
- `converted_to_member = true`
- `qr_code = null`

## 4. Auto Member Form Prefill

The UI calls:

```http
GET /api/crm/conversions/prefill/{trial_id}
```

Prefilled fields:

- name
- phone number
- age
- gender
- lead source
- attendance count

Receptionist enters only:

- membership plan
- package duration
- payment method
- revenue amount
- optional email/emergency contact

## 5. Conversion Validation Logic

Implemented checks:

- trial must belong to current tenant
- one trial can convert only once
- already enrolled trials cannot convert again
- existing conversion log blocks duplicate conversion
- phone number cannot already have an active membership
- all APIs require authenticated tenant user

Core rule:

```text
one trial = one conversion only
```

## 6. CRM Analytics Dashboard

Route:

```text
/crm/conversions
```

Owner-only dashboard cards:

- Total Trials
- Converted Members
- Conversion %
- Trial Revenue
- Best Lead Source
- Monthly Growth

Charts:

- conversion trends
- lead source performance
- trial vs enrolled ratio
- monthly trial revenue

## 7. Revenue Tracking System

Revenue is written to `conversion_logs.revenue_generated`.

When `revenue_generated > 0`, the system also creates:

- payment
- invoice
- transaction

This lets finance reports and CRM reports agree with each other.

## 8. Pipeline System

Pipeline stages:

1. New Trial
2. Active Trial
3. Expiring Soon
4. Converted
5. Expired

API:

```http
GET /api/crm/conversions/pipeline
```

Stage logic:

- `Enrolled` means Converted
- `Expired` means Expired
- created today means New Trial
- expiry within 2 days means Expiring Soon
- otherwise Active Trial

## 9. Receptionist Leaderboard

The leaderboard groups `conversion_logs` by `converted_by`.

Tracks:

- total conversions
- total revenue
- highest performing receptionist

This is owner-only because it is staff performance analytics.

## 10. Tenant Isolation

Every conversion query filters with `current_user.gym_id`.

Tenant-safe data:

- conversion logs
- analytics snapshot
- pipeline stages
- conversion prefill
- receptionist leaderboard

Super admins should use platform analytics, not tenant CRM databases.

## 11. Role-Based Access

Receptionist:

- prefill conversion form
- convert trial members
- manage trials

Gym owner:

- all conversion actions
- conversion analytics
- logs
- pipeline
- receptionist leaderboard

Super admin:

- blocked from tenant CRM conversion APIs

## 12. APIs

```http
GET /api/crm/conversions/prefill/{trial_id}
```

Returns trial data for the enrollment modal.

```http
POST /api/crm/trial-members/{trial_id}/convert
```

Converts trial into paid member.

Body:

```json
{
  "membership_plan": "Monthly",
  "duration_months": 1,
  "payment_method": "UPI",
  "revenue_generated": 2500,
  "email": "lead@example.com",
  "address": "Optional",
  "emergency_contact": "Optional"
}
```

```http
GET /api/crm/conversions/analytics
GET /api/crm/conversions/logs
GET /api/crm/conversions/pipeline
```

## 13. Security Best Practices

Use:

- JWT protected conversion APIs
- role checks
- tenant ownership checks
- duplicate conversion constraints
- audit logs
- server-side revenue writes
- QR disabling on conversion

Avoid:

- trusting tenant ID from frontend
- converting by phone alone
- allowing repeated enroll clicks
- showing staff performance dashboards to receptionists

## 14. Performance Optimization

Indexes added on:

- tenant
- trial member
- member
- conversion date
- converted by

For large tenants:

- keep `lead_conversion_analytics` as a cached summary
- calculate source and receptionist analytics by month
- paginate conversion logs
- code-split the analytics dashboard later if bundle size grows

## 15. Testing Checklist

Conversion:

- create trial
- open trial profile
- click Enroll Member
- verify name, phone, age, gender are prefilled
- enter plan, duration, payment method, revenue
- submit
- verify member was created
- verify trial status is `Enrolled`
- verify trial QR is disabled
- verify conversion log exists
- try converting again and expect duplicate error

Analytics:

- open `/crm/conversions` as gym owner
- verify cards update
- verify lead source chart updates
- verify revenue chart updates
- verify receptionist leaderboard updates

Tenant isolation:

- login as another tenant
- verify the converted trial is not visible
- verify conversion analytics do not include other tenant data

## 16. Common Mistakes And Fixes

Problem: duplicate conversion error.
Fix: trial is already enrolled or has a conversion log.

Problem: phone already has active membership.
Fix: use the existing member record instead of converting the same lead again.

Problem: analytics page forbidden.
Fix: conversion analytics are owner-only.

Problem: no payment was created.
Fix: `revenue_generated` must be greater than 0.

Problem: QR still shows after conversion.
Fix: refresh the trial list; backend sets `qr_code = null` during conversion.

## 17. Run

Backend:

```bash
cd backend
venv\Scripts\uvicorn.exe app.main:app --reload
```

Frontend:

```bash
cd frontend
npm run dev
```

Open:

```text
http://localhost:5173/crm/conversions
```
