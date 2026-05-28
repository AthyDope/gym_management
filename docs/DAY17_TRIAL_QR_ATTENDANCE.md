# Day 17 - Trial QR Attendance & Trial Workflow System

## 1. QR Attendance Architecture

A QR attendance system is a temporary credential system. The QR code is not the attendance record. It is a scannable carrier for a secure token. The backend verifies the token, checks the tenant, checks expiry, prevents duplicate attendance, writes attendance, and writes an audit log.

Trial workflow:

1. Receptionist creates a trial member.
2. If `trial_days = 1`, QR attendance stays disabled.
3. If `trial_days > 1`, the system can generate a temporary QR.
4. Reception scans the QR at every visit.
5. The backend validates tenant, token, expiry, and duplicate attendance.
6. On expiry, attendance is blocked with `Trial Expired`.
7. CRM asks the team to either enroll the lead or mark the trial expired.

Enterprise rule: never trust the frontend scanner. The scanner only captures QR text. All business decisions happen in FastAPI.

## 2. Attendance Database Schema

Implemented in `backend/app/models/models.py`.

PostgreSQL schema:

```sql
CREATE TABLE trial_attendance (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    trial_member_id INTEGER NOT NULL REFERENCES trial_members(id),
    attendance_date DATE NOT NULL,
    check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    qr_verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_trial_attendance_member_day
        UNIQUE (tenant_id, trial_member_id, attendance_date)
);

CREATE INDEX ix_trial_attendance_tenant_id ON trial_attendance(tenant_id);
CREATE INDEX ix_trial_attendance_trial_member_id ON trial_attendance(trial_member_id);
CREATE INDEX ix_trial_attendance_attendance_date ON trial_attendance(attendance_date);

CREATE TABLE qr_access_logs (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    trial_member_id INTEGER REFERENCES trial_members(id),
    qr_scan_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    scan_status VARCHAR(20) NOT NULL,
    ip_address VARCHAR(80),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_qr_access_logs_tenant_id ON qr_access_logs(tenant_id);
CREATE INDEX ix_qr_access_logs_trial_member_id ON qr_access_logs(trial_member_id);
CREATE INDEX ix_qr_access_logs_scan_status ON qr_access_logs(scan_status);
```

Audit logging records success, expired, and invalid scans. Attendance records answer "who visited"; QR logs answer "what happened at the gate."

## 3. QR Generation System

Files:

- `backend/app/attendance/utils/qr_tokens.py`
- `backend/app/attendance/services.py`
- `backend/app/attendance/routes/trial_attendance.py`

Installed package already present:

```bash
cd backend
venv\Scripts\pip.exe install qrcode[pil] python-jose
```

QR is generated only when `trial_days > 1`. The QR payload contains:

```json
{
  "trial_member_id": 12,
  "tenant_id": 4,
  "expiry_date": "2026-06-03",
  "token": "signed.jwt.token"
}
```

The token is signed with `QR_SECRET_KEY`, falling back to `JWT_SECRET_KEY` or `SECRET_KEY`.

Recommended `.env`:

```env
QR_SECRET_KEY=replace-with-long-random-secret
```

## 4. QR Validation Logic

Validation checks:

- token has valid signature
- token type is `trial_attendance`
- token tenant equals current authenticated tenant
- trial exists in current tenant database
- trial is active
- trial expiry date is not in the past
- QR is enabled for the trial
- attendance was not already marked today

Expired QR behavior:

```json
{
  "detail": "Trial Expired"
}
```

## 5. Attendance APIs

Base path: `/api/attendance/trials`

```http
POST /{trial_id}/qr
```

Generate temporary QR. Roles: `GYM_OWNER`, `RECEPTIONIST`.

```http
POST /verify
```

Verify QR without marking attendance.

```http
POST /scan
```

Scan QR and mark attendance.

```http
POST /mark-attendance
```

Same attendance marking rule, useful for scanner integrations.

```http
GET /history?limit=100
```

Trial attendance history.

```http
GET /logs?limit=100
```

QR access audit logs.

```http
GET /stats
```

Owner-only analytics.

Example scan body:

```json
{
  "qr_payload": {
    "trial_member_id": 12,
    "tenant_id": 4,
    "expiry_date": "2026-06-03",
    "token": "signed.jwt.token"
  }
}
```

## 6. QR Scanner UI

Implemented in:

- `frontend/src/attendance/pages/TrialAttendanceDashboard.jsx`
- route: `/attendance/trials`
- sidebar item: `Trial QR Attendance`

The UI includes:

- premium scanner panel
- camera QR scanning using the installed `html5-qrcode` package
- success and error toast states
- generated QR preview modal
- trial attendance history
- QR access logs
- analytics charts using Recharts

Install scanner package if needed:

```bash
cd frontend
npm install html5-qrcode
```

## 7. Attendance Analytics

Dashboard cards:

- Total Trial Visits
- Today's Visits
- Active Trial Members
- Expired Trial Members
- Conversion Candidates

Charts:

- daily trial attendance
- weekly trial visits
- attendance trends

Lead scoring:

- engagement score = trial visits x 25, capped at 100
- conversion candidates = active trials with 2+ visits

## 8. Trial Expiry Workflow

When QR scan returns `Trial Expired`, the UI opens a workflow modal:

1. Enroll Member
2. Mark Expired

Enroll calls the existing trial conversion API:

```http
POST /api/crm/trial-members/{trial_id}/convert
```

Mark expired calls:

```http
POST /api/crm/trial-members/{trial_id}/mark-expired
```

## 9. Tenant Isolation

Every query filters by authenticated `current_user.gym_id`.

Important tenant checks:

- QR token includes `tenant_id`
- API rejects QR if token tenant differs from current tenant
- attendance history filters by tenant
- access logs filter by tenant
- stats filter by tenant

This prevents one gym from scanning, viewing, or reporting another gym's trial attendance.

## 10. Role-Based Access

Implemented rules:

- `RECEPTIONIST`: generate QR, scan QR, verify QR, view history and logs
- `GYM_OWNER`: all receptionist actions plus stats
- `SUPER_ADMIN`: not allowed into tenant attendance APIs

Platform analytics should stay separate from tenant attendance databases.

## 11. Security Best Practices

Use:

- signed QR tokens
- short-lived trial credentials
- server-side expiry checks
- duplicate attendance prevention
- tenant validation
- audit logs for every failed or successful scan
- protected APIs with JWT
- separate tenant databases

Avoid:

- putting raw secrets in QR payloads
- trusting `tenant_id` from the browser
- marking attendance before token validation
- allowing one QR to mark multiple visits per day
- deleting audit logs casually

## 12. Performance Optimization

Indexes added:

- `trial_attendance.tenant_id`
- `trial_attendance.trial_member_id`
- `trial_attendance.attendance_date`
- `qr_access_logs.tenant_id`
- `qr_access_logs.scan_status`

For scale:

- keep QR verification stateless with signed tokens
- query analytics by tenant and date range
- aggregate large history tables later with daily rollup tables
- lazy-load charts on frontend if dashboard grows

## 13. Testing Checklist

Backend:

- Create 1 day trial, verify QR generation fails.
- Create 2-7 day trial, generate QR successfully.
- Scan valid QR, attendance is created.
- Scan same QR again same day, expect duplicate error.
- Change expiry date to yesterday, scan QR, expect `Trial Expired`.
- Login as another tenant and scan QR, expect tenant mismatch.
- Check `qr_access_logs` after success, invalid, and expired scans.

Frontend:

- Open `/attendance/trials`.
- Generate QR for active multi-day trial.
- Scan generated QR from another device or screen.
- Confirm cards and tables update.
- Confirm expired workflow modal offers enroll or mark expired.

Run:

```bash
cd backend
venv\Scripts\uvicorn.exe app.main:app --reload
```

```bash
cd frontend
npm run dev
```

Then open:

```text
http://localhost:5173/attendance/trials
```

## 14. Common Mistakes And Fixes

Problem: QR generation says disabled.
Fix: trial must have `trial_days > 1`.

Problem: QR scans but attendance is not marked.
Fix: make sure the scanner sends the `token` or full `qr_payload`.

Problem: tenant mismatch.
Fix: login with the same gym tenant that generated the QR.

Problem: duplicate attendance.
Fix: this is expected. One trial member can check in once per day.

Problem: camera does not start.
Fix: browser camera permissions and HTTPS/localhost are required for webcam access.

Problem: owner stats fail for receptionist.
Fix: stats API is owner-only by design; receptionists can scan and view operational history.
