# Day 16: Trial Member CRM

## 1. CRM Architecture

A CRM tracks prospects before they become paying customers. In a gym SaaS product, trial members are leads. Receptionists capture them, record trial duration, follow attendance, and later convert good leads into paid members.

Day 16 stores trial CRM data inside each tenant database, not the platform database. That gives tenant isolation automatically:

- Oxygen Fitness sees only Oxygen Fitness trial leads.
- FitZone sees only FitZone trial leads.
- Super Admin does not manage tenant CRM records directly.

## 2. Trial Lifecycle

1. Receptionist adds a trial member.
2. Backend validates the phone number has never used a free trial.
3. Receptionist selects 1 to 7 trial days.
4. Backend calculates `expiry_date = start_date + trial_days`.
5. If `trial_days > 1`, backend creates a trial QR token.
6. Attendance count can be incremented during the trial.
7. When expired, CRM asks for a follow-up:
   - Enroll Member
   - Mark Expired
8. Enroll creates a paid `members` record and marks the trial as `Enrolled`.

## 3. Database Table

Tenant DB table: `trial_members`

Important fields:

- `phone_number` is unique.
- `trial_days` is validated from 1 to 7.
- `status` is `Active`, `Expired`, or `Enrolled`.
- `converted_to_member` prevents duplicate conversion.
- `tenant_id` stores the platform gym id for audit clarity.

## 4. Backend Files

- Model: `backend/app/models/models.py`
- Schemas: `backend/app/crm/schemas.py`
- Service: `backend/app/crm/service.py`
- Routes: `backend/app/crm/routes.py`
- Router registration: `backend/app/main.py`

APIs:

- `POST /api/crm/trial-members`
- `GET /api/crm/trial-members`
- `GET /api/crm/trial-members/{trial_id}`
- `PUT /api/crm/trial-members/{trial_id}`
- `DELETE /api/crm/trial-members/{trial_id}`
- `GET /api/crm/trial-members/analytics`
- `POST /api/crm/trial-members/{trial_id}/attendance`
- `POST /api/crm/trial-members/{trial_id}/mark-expired`
- `POST /api/crm/trial-members/{trial_id}/convert`

## 5. Frontend Files

- Page: `frontend/src/crm/trial-members/TrialMembers.jsx`
- API integration: `frontend/src/services/api.js`
- Route: `/crm/trials`
- Sidebar menu: `Trial CRM`

## 6. Search & Filters

The list supports:

- Search by name
- Search by phone
- Filter by status
- Filter by lead source
- Filter by expiry window

This is implemented with query parameters so it can scale into pagination and indexed PostgreSQL queries.

## 7. Security

- APIs require `GYM_OWNER` or `RECEPTIONIST`.
- Tenant middleware selects the correct tenant DB before route logic runs.
- Phone uniqueness is enforced in the tenant table.
- Trial conversion checks `converted_to_member` before creating a paid member.

## 8. Testing Checklist

- Login as gym owner or receptionist.
- Open `/crm/trials`.
- Add a trial member with a unique phone number.
- Try adding the same phone number again and confirm the API returns:
  `This number has already used a free trial.`
- Create a 1-day trial and confirm QR is empty/manual.
- Create a 2-day trial and confirm QR token appears in details.
- Mark attendance.
- Mark trial expired.
- Convert a trial to paid member.
- Confirm converted member appears in `/members`.
- Login as another tenant and confirm the trial is not visible.

## 9. Common Mistakes

- Storing trial leads in `platform_db`; this breaks tenant isolation.
- Trusting frontend validation only; phone uniqueness must be backend enforced.
- Letting expired trials remain active forever; status must refresh when CRM data loads.
- Converting the same lead multiple times; use `converted_to_member`.
- Making trial duration free text; use a 1 to 7 day dropdown.
