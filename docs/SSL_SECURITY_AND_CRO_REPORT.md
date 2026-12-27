# DevNexus Tech — SSL/TLS, Security Headers & Conversion Optimization Report

**Live Production URL:** https://devnexus-tech.vercel.app/  
**Audit Date:** December 25, 2026  

---

## 1. SSL/TLS Certificate & HTTPS Inspection (Actual Measured Output)

Inspected directly against `devnexus-tech.vercel.app` using Python TLS socket verification and HTTP redirect tracing:

| Check | Observed Live Result | Status |
| :--- | :--- | :--- |
| **TLS Protocol** | `TLSv1.3` | Active & Modern |
| **Certificate Subject** | `CN=*.vercel.app` (Vercel Managed Let's Encrypt / GTS) | Valid |
| **Certificate Issuer** | `C=US, O=Google Trust Services, CN=WR1` | Trusted Public CA |
| **Certificate Validity** | `Oct 31 11:46:10 2026 GMT` → `Jan 29 11:46:09 2027 GMT` (auto-renewed by Vercel) | Active |
| **Hostname Coverage (SAN)** | `DNS:*.vercel.app` | Matches `devnexus-tech.vercel.app` |
| **HTTP → HTTPS Redirect** | `http://devnexus-tech.vercel.app/` → `308 Permanent Redirect` → `https://devnexus-tech.vercel.app/` | Enforced |
| **Custom Domains (`devnexus-tech.com` / `devnexustech.com`)** | DNS check returned `[Errno 11001] getaddrinfo failed` (not resolving publicly yet) | Requires External Registrar DNS |

> **Action for External Account Access:** Once you configure registrar DNS records for a custom domain (pointing `A @ -> 76.76.21.21` and `CNAME www -> cname.vercel-dns.com`, plus assigning it in Vercel Dashboard -> Domains), Vercel automatically issues a managed certificate for that hostname. Do **not** generate self-signed certificates. Until a custom domain resolves publicly, canonical URLs, sitemaps, and Open Graph metadata point reliably to `https://devnexus-tech.vercel.app`.

---

## 2. HTTP Security Headers Audit & Remediation

### Finding Before Changes
While Vercel's edge automatically emitted `Strict-Transport-Security`, static SPA responses served from `dist/` (`vercel.json` rewrites) omitted `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy`.

### Implemented Configuration (`vercel.json` + `server/security.py`)
Both the **Vercel Edge config** (`vercel.json` `headers` for `/(.*)`) and **Flask backend middleware** (`server/security.py` `apply_security_headers()`) now emit:

| Header | Configured Value | Protection |
| :--- | :--- | :--- |
| **`Strict-Transport-Security`** | `max-age=63072000; includeSubDomains; preload` | Forces HTTPS connections across subdomains |
| **`Content-Security-Policy`** | Restricts `default-src 'self'`, allows Google Fonts, Appwrite endpoints, Vercel Analytics/SpeedInsights, optional consented GTM/GA4, blocks framing via `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` | Defends against XSS & clickjacking without breaking Appwrite auth, fonts, or analytics |
| **`X-Content-Type-Options`** | `nosniff` | Prevents MIME-type sniffing |
| **`X-Frame-Options`** | `DENY` | Legacy clickjacking protection alongside CSP `frame-ancestors 'none'` |
| **`Referrer-Policy`** | `strict-origin-when-cross-origin` | Protects full query paths on cross-origin navigation |
| **`Permissions-Policy`** | `camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()` | Disables unused sensitive browser APIs |

*Note: `vercel.json` header changes take effect on `https://devnexus-tech.vercel.app/` once redeployed to Vercel Production; local Flask `/api/*` header emission is verified immediately via `tests/test_backend_api.py`.*

---

## 3. Contact Form, Ecosystem Readiness & Conversion Optimization

### Conversion Improvements Implemented
1. **Landing Page Positioning & CTAs (`HomePage.tsx`):**
   - Clear headline (*"Turning Ideas Into Powerful Digital Solutions."*), paired with **"Start Your Project"** primary CTA and **"Explore Our Services"** secondary CTA.
   - Clean 9-card **"What We Build"** one-line services overview with icons, one-line descriptions, *Learn More*, and *Request Quote* links.
   - Direct conversion section linking WhatsApp (`+92 340 4942126`), Email (`wa363969@gmail.com`), and Project Scope Wizard (`/start-project`).
2. **Contact Form Validation & Optional Budget (`ContactPage.tsx` + `server/routes/public.py`):**
   - Fields: Full Name, Email Address, Phone/WhatsApp, Company, Country, Service Required, **Project Budget (optional)**, Project Details, plus bot honeypot (`_gotcha`) and server rate limiting (`10/300s`).
   - Honest outcome reporting: displays database inquiry ID on save and truthfully discloses email status when `RESEND_API_KEY` / `SMTP` credentials are unconfigured—never faking email delivery.
3. **Consent-Gated Ecosystem & Conversion Event Tracking (`client/src/lib/analytics.ts` + `ConsentBanner.tsx`):**
   - Tracks `whatsapp_click`, `email_click`, `contact_form_submit`, `project_brief_submit`, `service_inquiry_click`, `consultation_request`, and `cta_click`.
   - Events dispatch to Google Analytics 4 (`window.gtag`) / Google Tag Manager (`window.dataLayer`) **only after explicit user consent**, while local non-PII session diagnostics appear in `/admin` -> *GEO / AEO Monitor*.
   - **Verified Account Setup Status:** GA4 (`VITE_GA4_MEASUREMENT_ID`), GTM (`VITE_GTM_CONTAINER_ID`), Meta Pixel (`VITE_META_PIXEL_ID`), and Google Search Console (`GSC_VERIFICATION_TOKEN`) remain configurable via environment variables and are **not claimed as connected** without verified account credentials.
