# Day 19 - Advanced CRM Intelligence & SaaS Integration

## 1. Advanced CRM Architecture

Day 19 turns Trial CRM into business intelligence. Trial records are the lead source of truth, attendance shows engagement, conversion logs show sales success, and exports/reports make the data useful for owners.

Enterprise CRM intelligence answers:

- Which lead sources create the most trials?
- Which sources convert best?
- Which receptionist creates and converts the most leads?
- How much revenue came from trials?
- Where do leads drop off in the funnel?
- Which reports were generated and by whom?

The system now has four layers:

- Operational CRM: trials, attendance, QR, conversion.
- BI snapshots: lead source and receptionist performance tables.
- Reporting: report records and export audit records.
- Dashboard: charts, filters, leaderboards, funnel, and live refresh.

## 2. BI Database Schema

Implemented in `backend/app/models/models.py`.

```sql
CREATE TABLE receptionist_performance (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    receptionist_id VARCHAR(150) NOT NULL,
    total_trials_created INTEGER NOT NULL DEFAULT 0,
    total_conversions INTEGER NOT NULL DEFAULT 0,
    total_revenue_generated DOUBLE PRECISION NOT NULL DEFAULT 0,
    conversion_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_receptionist_performance_tenant_user UNIQUE (tenant_id, receptionist_id)
);

CREATE TABLE crm_reports (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    report_name VARCHAR(150) NOT NULL,
    report_type VARCHAR(50) NOT NULL,
    generated_by VARCHAR(150),
    generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    file_path VARCHAR(255)
);

CREATE TABLE trial_exports (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    export_type VARCHAR(50) NOT NULL,
    export_status VARCHAR(30) NOT NULL DEFAULT 'Generated',
    generated_by VARCHAR(150),
    generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE lead_source_analytics (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    lead_source VARCHAR(40) NOT NULL,
    total_trials INTEGER NOT NULL DEFAULT 0,
    total_conversions INTEGER NOT NULL DEFAULT 0,
    conversion_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    revenue_generated DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT uq_lead_source_analytics_tenant_source UNIQUE (tenant_id, lead_source)
);
```

These tables are BI snapshots and audit records. The source of truth remains `trial_members`, `trial_attendance`, and `conversion_logs`.

## 3. Receptionist Performance System

Implemented in:

- `backend/app/crm/intelligence/service.py`
- `frontend/src/crm/intelligence/CrmIntelligenceDashboard.jsx`

Tracks:

- total trials created
- total conversions
- total revenue generated
- conversion success rate

Leaderboard sorting is revenue-first, with conversion count and conversion rate visible for owner review.

## 4. CRM Intelligence Dashboard

Route:

```text
/crm/intelligence
```

Dashboard includes:

- Trial Conversion Funnel
- Best Lead Sources
- Revenue Per Lead Source
- Conversion Growth
- Trial Retention Analytics
- Peak Trial Days
- Monthly CRM Revenue trend
- Receptionist Performance
- Report/export history

Charts use Recharts.

## 5. Advanced Filtering

API filters:

- lead source
- receptionist
- conversion status
- revenue min/max
- date range
- trial duration
- attendance count

Endpoint:

```http
GET /api/crm/intelligence/dashboard
```

Example:

```http
GET /api/crm/intelligence/dashboard?lead_source=Instagram&conversion_status=Converted&revenue_min=1000
```

## 6. Export System

Implemented in:

- `backend/app/crm/exports/service.py`
- `backend/app/crm/exports/routes.py`

Uses installed packages:

- `pandas`
- `openpyxl`
- `reportlab`

No new installation required.

Exports:

```http
GET /api/crm/exports/trials?export_format=xlsx
GET /api/crm/exports/trials?export_format=csv
GET /api/crm/exports/trials?export_format=pdf
GET /api/crm/exports/conversions?export_format=xlsx
GET /api/crm/exports/conversions?export_format=pdf
```

Every export writes audit records to:

- `trial_exports`
- `crm_reports`

## 7. Funnel Analytics

Stages:

1. New Trials
2. Active Trials
3. Expiring Soon
4. Converted
5. Expired

Each stage shows count, percentage, and drop-off. This is sales pipeline intelligence: it tells the gym owner where lead momentum is being lost.

## 8. Lead Source Intelligence

Lead source analytics tracks:

- total trials
- total conversions
- conversion rate
- revenue generated

Example:

```text
Instagram -> 40% conversion
Walk-in -> 18% conversion
Referral -> highest revenue
```

This helps owners decide where marketing spend should go.

## 9. Real-Time Dashboard Updates

The frontend refreshes CRM intelligence every 30 seconds.

This is simple polling, which is the safest first real-time pattern:

- easy to debug
- works behind most hosting platforms
- no WebSocket infrastructure required

Later, this can evolve to Server-Sent Events or WebSockets.

## 10. Tenant Isolation

Every BI query filters by `current_user.gym_id`.

Tenant-scoped data:

- reports
- exports
- analytics
- receptionist rankings
- lead source analytics
- funnel metrics

One gym cannot access another gym's reports or exports.

## 11. Role-Based CRM Intelligence

Gym owner:

- all intelligence
- exports
- reports
- receptionist rankings

Receptionist:

- CRM intelligence endpoint returns self-scoped data
- no export or report APIs

Super admin:

- not allowed into tenant CRM BI APIs
- should use platform-wide analytics separately

## 12. Security Best Practices

Implemented:

- protected CRM intelligence APIs
- owner-only export/report APIs
- tenant filtering on every query
- export audit logs
- report generation audit logs
- no tenant ID accepted from frontend

Avoid:

- public export URLs
- cross-tenant report downloads
- unaudited report generation
- showing staff rankings to receptionists

## 13. Performance Optimization

Indexes exist on tenant/status/date-heavy tables. Day 19 also stores BI snapshots:

- `receptionist_performance`
- `lead_source_analytics`

For larger tenants:

- schedule snapshot refreshes nightly
- paginate report history
- stream large exports
- add date-partitioned attendance/conversion tables
- code-split the CRM intelligence page

## 14. Frontend Structure

Added:

```text
frontend/src/crm/intelligence/CrmIntelligenceDashboard.jsx
```

Expected scalable layout:

```text
frontend/src/crm/
  intelligence/
  reports/
  leaderboard/
  exports/
  analytics/
  components/
```

## 15. Backend Structure

Added:

```text
backend/app/crm/
  intelligence/
  reports/
  exports/
```

The existing conversion analytics remain in:

```text
backend/app/crm/conversion/
backend/app/crm/analytics/
backend/app/crm/pipeline/
```

## 16. Testing Checklist

Analytics:

- create trials from multiple lead sources
- convert at least one trial
- add revenue during conversion
- open `/crm/intelligence`
- verify funnel, revenue, and lead source charts update

Filters:

- filter by lead source
- filter by converted status
- filter by revenue range
- filter by attendance count
- verify numbers change

Exports:

- export trials as Excel
- export trials as CSV
- export conversions as PDF
- verify `crm_reports` and `trial_exports` records are created

RBAC:

- owner can open dashboard and export
- receptionist sees self-scoped intelligence
- receptionist cannot call export/report APIs
- another tenant cannot see current tenant analytics

## 17. Common Mistakes And Fixes

Problem: dashboard has no data.
Fix: create trials and conversions first.

Problem: exports are empty.
Fix: check active filters; they apply to trial exports.

Problem: PDF export only shows some rows.
Fix: current lightweight PDF export limits visible rows per simple report page; use Excel for full data review.

Problem: receptionist leaderboard is empty.
Fix: trial `created_by` and conversion `converted_by` are populated from logged-in user email.

Problem: build warns about large chunks.
Fix: later code-split analytics routes with dynamic imports.

## 18. Run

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
http://localhost:5173/crm/intelligence
```
