# Hostinger Node.js Deployment Guide — DevNexus Tech

The complete DevNexus Tech backend has been implemented in **Node.js (Express)** at `src/server.js`, using pure-JavaScript / WASM dependencies (`express`, `cors`, `dotenv`, `nodemailer`, `pg`, `sql.js`) so `npm install` runs reliably on **Hostinger Node.js 20.x / 22.x** with zero native C++ compilation (`node-gyp`).

> **Note:** The legacy Python Flask backend (`server/` + `api/index.py`) remains untouched so the existing Vercel deployment continues to work independently.

---

## 1. Hostinger hPanel Web App Form Settings

Fill out the Hostinger Node.js deployment form with these exact values:

| Field | Value |
| :--- | :--- |
| **Framework preset** | `Other` *(or `Express` if offered)* |
| **Node version** | `22.x` |
| **Runtime** | `Node.js` |
| **Root directory** | `./` |
| **Build command** | `npm run build` |
| **Package manager** | `npm` |
| **Output directory** | `dist` |
| **Entry file** | `src/server.js` |

When Hostinger runs `npm run build`, `build.cjs` installs `client/` dependencies, builds the Vite React SPA into `client/dist`, and copies it to `dist/`. Then Hostinger starts `node src/server.js`, which serves:

- All `/api/*` endpoints (public catalog, contact form, auth session sync, client portal, Central AI Brain, payments, webhooks, and admin CRM/AI controls)
- Static files (`/assets/*` with immutable caching, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/og-image.svg`)
- SPA history fallback to `dist/index.html` for React Router paths (`/services`, `/insights`, `/faq`, `/portfolio`, `/contact`, `/admin`, etc.)
- Security headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)

---

## 2. Environment Variables (Hostinger hPanel)

Add the variables listed in [`.env.example`](../.env.example). Minimum recommended values for production:

```text
NODE_ENV=production
PUBLIC_SITE_URL=https://your-domain.com
ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
SECRET_KEY=<generate-strong-random-string>
ADMIN_API_KEY=<generate-strong-admin-key>
ADMIN_EMAILS=wa363969@gmail.com
APPWRITE_ENDPOINT=https://nyc.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=6b0915040038175e2418
APPWRITE_DATABASE_ID=devnexus_db
APPWRITE_API_KEY=<your-appwrite-server-api-key>
VITE_API_BASE_URL=
VITE_APPWRITE_ENDPOINT=https://nyc.cloud.appwrite.io/v1
VITE_APPWRITE_PROJECT_ID=6b0915040038175e2418
VITE_APPWRITE_DATABASE_ID=devnexus_db
VITE_COMPANY_EMAIL=wa363969@gmail.com
VITE_WHATSAPP_NUMBER=923404942126
NOTIFICATION_RECEIVER=wa363969@gmail.com
```

> Leave `VITE_API_BASE_URL` **empty** when hosting both frontend and Node.js backend together on Hostinger, so the browser calls same-origin `/api/*` directly with zero CORS friction.

### Database Persistence
- **PostgreSQL (recommended for long-term production):** Set `DATABASE_URL=postgresql://...` (Supabase, Neon, or Hostinger VPS Postgres).
- **Zero-config SQLite (default):** When `DATABASE_URL` is unset, `sql.js` creates and atomically persists `./data/devnexus.db`. Make sure your hosting plan preserves disk writes across restarts.

### Email (Hostinger Business Email / Resend)
- **Resend:** Set `RESEND_API_KEY` + `EMAIL_FROM`.
- **Hostinger SMTP:** Leave `RESEND_API_KEY` empty and set `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER=hello@your-domain.com`, `SMTP_PASS=<mailbox-password>`.

---

## 3. Post-Deploy Verification Checklist

1. `GET https://your-domain.com/api/health` → confirms `"runtime": "node.js"`, `"database": "connected"`.
2. `GET https://your-domain.com/api/public/bootstrap` → returns 9 services, 5 concept portfolio items, 3 demo testimonials.
3. Submit a test inquiry on `/contact` and verify it appears in `/admin` (using your `ADMIN_API_KEY` or verified Appwrite admin account).
4. Add your Hostinger domain in **Appwrite Console → Overview → Platforms** so Google OAuth & Email login work.
5. Verify `/robots.txt`, `/sitemap.xml`, and `/llms.txt`, and submit `sitemap.xml` in Google Search Console.
6. Update Meta WhatsApp webhook callback URL to `https://your-domain.com/api/webhooks/whatsapp` if migrating off Vercel.

---

## 4. Local Testing

```bash
npm install
npm run build
npm run test:node
npm start
```
