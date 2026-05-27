# Day 15: Branding, Tenant Customization & Production Deployment

## 1. SaaS Branding Architecture

White-label SaaS means every tenant uses the same application code, but receives a tenant-specific brand layer. In this project, the platform database owns that brand layer:

- `tenant_branding`: logo, colors, favicon, invoice footer
- `tenant_settings`: timezone, currency, date format, dashboard preferences
- `tenant_domains`: subdomain, optional custom domain, SSL status

The frontend detects the tenant subdomain, calls the platform config API, then applies CSS variables, title, favicon, sidebar logo, invoice branding, and portal name at runtime.

## 2. Backend Files

- Models: `backend/app/platform/models.py`
- Migration helper: `backend/app/platform/schema_upgrades.py`
- Branding service: `backend/app/branding/service.py`
- Branding APIs: `backend/app/branding/routes.py`
- Invoice branding: `backend/app/services/invoice_service.py`
- Static serving: `backend/app/main.py`

## 3. Frontend Files

- Theme engine: `frontend/src/themes/themeEngine.js`
- Tenant loader: `frontend/src/tenant/TenantContext.jsx`
- Branding page: `frontend/src/settings/BrandingSettings.jsx`
- API helpers: `frontend/src/services/platformApi.js`
- Route: `/settings/branding`

## 4. Dynamic Theme Flow

1. Browser opens `goldsgym.yourapp.com`.
2. `detectTenantSubdomain()` extracts `goldsgym`.
3. Frontend calls `/api/platform/tenants/goldsgym/config`.
4. Backend loads platform branding for that gym.
5. React applies:
   - `--color-primary`
   - `--color-primaryHover`
   - `--color-success`
   - `document.title`
   - favicon URL
6. Tenant shell now feels like the gym's own ERP.

## 5. Upload System

Brand uploads are limited to image files:

- PNG
- JPG
- WEBP
- ICO

Maximum size is 2MB. Files are stored under:

```text
uploads/branding/{gym_id}/
```

The backend serves this folder at:

```text
/uploads
```

Production systems should move this to S3, Cloudinary, or another object store when file traffic grows.

## 6. Wildcard Subdomains

DNS:

```text
A     yourapp.com        -> frontend host
CNAME *.yourapp.com      -> frontend host
CNAME api.yourapp.com    -> backend host
```

Frontend routing:

- `admin.yourapp.com`: platform admin
- `goldsgym.yourapp.com`: Gold's Gym tenant
- `fitzone.yourapp.com`: FitZone tenant

Backend tenant resolution:

- request host or `X-Tenant-Subdomain`
- platform DB lookup
- subscription validation
- tenant DB session selection

## 7. Vercel + Render + Neon

Frontend on Vercel:

```text
VITE_API_URL=https://api.yourapp.com
VITE_PLATFORM_NAME=GymFlow
```

Backend on Render:

```text
DATABASE_URL=postgresql://...
PLATFORM_DATABASE_URL=postgresql://...
SECRET_KEY=...
JWT_SECRET_KEY=...
CORS_ORIGINS=https://yourapp.com
CORS_ORIGIN_REGEX=https://.*\.yourapp\.com
UPLOAD_PATH=uploads
PUBLIC_APP_DOMAIN=yourapp.com
```

Database on Neon:

- one platform database
- tenant database per gym
- connection strings stored in environment variables
- run Alembic migrations for production

## 8. Nginx Reverse Proxy Basics

Nginx receives traffic and forwards it:

```nginx
server {
  server_name api.yourapp.com;
  location / {
    proxy_pass http://backend:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}

server {
  server_name *.yourapp.com yourapp.com;
  location / {
    proxy_pass http://frontend:5173;
    proxy_set_header Host $host;
  }
}
```

SSL is usually handled by Vercel/Render automatically. On a VPS, use Certbot with wildcard certificates through DNS validation.

## 9. Testing Checklist

- Login as gym owner.
- Open `/settings/branding`.
- Upload a logo and favicon.
- Change primary and secondary colors.
- Save settings.
- Confirm sidebar logo/name updates.
- Confirm browser title updates.
- Download an invoice and confirm brand color/footer.
- Test `goldsgym.localhost` using `X-Tenant-Subdomain` fallback in local dev.
- Test expired subscription still blocks APIs after branding changes.

## 10. Security Best Practices

- Validate MIME type and file size.
- Store tenant uploads inside tenant-scoped folders.
- Do not let receptionists update branding.
- Never trust frontend subdomain alone; backend validates tenant and token.
- Keep custom domain changes in Super Admin review for real production.
- Use signed object-store URLs for private files in larger SaaS deployments.

## 11. Performance Notes

- Branding is loaded once in `TenantProvider`.
- Theme changes use CSS variables, so components do not need rewrites.
- Logos should be compressed before upload.
- Use CDN-backed object storage for production assets.
- Cache public branding config with short TTL once the product stabilizes.

## 12. Common Mistakes

- Hardcoding `GymFlow` in invoices and headers after adding branding.
- Applying colors only in React state instead of CSS variables.
- Letting uploaded filenames come from users.
- Forgetting wildcard CORS for tenant subdomains.
- Treating custom domains as verified before DNS and SSL checks pass.
