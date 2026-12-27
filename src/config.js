'use strict';

/**
 * DEVNEXUS TECH — Backend Configuration & Integration Readiness Inspector (Node.js).
 * Reads environment variables cleanly without exposing secrets in API responses.
 */

const path = require('path');
const dotenv = require('dotenv');

const ROOT_DIR = path.resolve(__dirname, '..');

// Load root .env first, then optional server/.env (existing OS env vars take precedence)
dotenv.config({ path: path.join(ROOT_DIR, '.env') });
dotenv.config({ path: path.join(ROOT_DIR, 'server', '.env') });

function clean(name, fallback = '') {
  const val = process.env[name];
  if (typeof val === 'string') return val.trim();
  return fallback;
}

function isRealSecret(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lowered = trimmed.toLowerCase();
  const placeholders = ['your-', 'change-this', 'placeholder', 'example', 'xxxx', '<'];
  return !placeholders.some((p) => lowered.includes(p));
}

function buildAllowedOrigins() {
  const base = clean(
    'ALLOWED_ORIGINS',
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5000,http://127.0.0.1:5000'
  )
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  for (const key of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL', 'PUBLIC_SITE_URL']) {
    const val = clean(key, '');
    if (!val) continue;
    const normalized = val.startsWith('http://') || val.startsWith('https://')
      ? val.replace(/\/+$/, '')
      : `https://${val.replace(/\/+$/, '')}`;
    base.push(normalized);
  }
  return Array.from(new Set(base));
}

const config = {
  ROOT_DIR,
  get NODE_ENV() { return clean('NODE_ENV', 'development'); },
  get FLASK_ENV() { return clean('FLASK_ENV', clean('NODE_ENV', 'development')); },
  get PORT() { return parseInt(clean('PORT', '5000'), 10) || 5000; },
  get SECRET_KEY() { return clean('SECRET_KEY', 'devnexus-local-dev-secret-change-me'); },
  get ADMIN_API_KEY() { return clean('ADMIN_API_KEY', ''); },
  get ADMIN_EMAILS() {
    return clean('ADMIN_EMAILS', '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  },
  get ALLOWED_ORIGINS() { return buildAllowedOrigins(); },
  get PUBLIC_SITE_URL() { return clean('PUBLIC_SITE_URL', 'https://devnexus-tech.vercel.app').replace(/\/+$/, ''); },

  // Database
  get DATABASE_URL() { return clean('DATABASE_URL', ''); },
  get SQLITE_PATH() {
    return clean('SQLITE_PATH', path.join(ROOT_DIR, 'data', 'devnexus.db'));
  },

  // Appwrite
  get APPWRITE_ENDPOINT() { return clean('APPWRITE_ENDPOINT', 'https://cloud.appwrite.io/v1').replace(/\/+$/, ''); },
  get APPWRITE_PROJECT_ID() { return clean('APPWRITE_PROJECT_ID', ''); },
  get APPWRITE_API_KEY() { return clean('APPWRITE_API_KEY', ''); },
  get APPWRITE_DATABASE_ID() { return clean('APPWRITE_DATABASE_ID', 'devnexus_db'); },
  get APPWRITE_COLLECTION_INQUIRIES() { return clean('APPWRITE_COLLECTION_INQUIRIES', 'inquiries'); },
  get APPWRITE_COLLECTION_PROFILES() { return clean('APPWRITE_COLLECTION_PROFILES', 'profiles'); },
  get APPWRITE_COLLECTION_PROJECTS() { return clean('APPWRITE_COLLECTION_PROJECTS', 'projects'); },
  get APPWRITE_COLLECTION_PORTFOLIO() { return clean('APPWRITE_COLLECTION_PORTFOLIO', 'portfolio'); },
  get APPWRITE_COLLECTION_SERVICES() { return clean('APPWRITE_COLLECTION_SERVICES', 'services'); },
  get APPWRITE_COLLECTION_TESTIMONIALS() { return clean('APPWRITE_COLLECTION_TESTIMONIALS', 'testimonials'); },
  get APPWRITE_BUCKET_ID() { return clean('APPWRITE_BUCKET_ID', 'project_briefs'); },
  get APPWRITE_ADMIN_TEAM_ID() { return clean('APPWRITE_ADMIN_TEAM_ID', ''); },

  // Email
  get RESEND_API_KEY() { return clean('RESEND_API_KEY', ''); },
  get SENDGRID_API_KEY() { return clean('SENDGRID_API_KEY', ''); },
  get EMAIL_FROM() { return clean('EMAIL_FROM', 'DEVNEXUS TECH <onboarding@resend.dev>'); },
  get NOTIFICATION_RECEIVER() { return clean('NOTIFICATION_RECEIVER', 'wa363969@gmail.com'); },
  get SMTP_HOST() { return clean('SMTP_HOST', 'smtp.gmail.com'); },
  get SMTP_PORT() { return parseInt(clean('SMTP_PORT', '587'), 10) || 587; },
  get SMTP_USER() { return clean('SMTP_USER', ''); },
  get SMTP_PASS() { return clean('SMTP_PASS', ''); },

  // WhatsApp Business Cloud API
  get WHATSAPP_PHONE_NUMBER_ID() { return clean('WHATSAPP_PHONE_NUMBER_ID', ''); },
  get WHATSAPP_ACCESS_TOKEN() { return clean('WHATSAPP_ACCESS_TOKEN', ''); },
  get WHATSAPP_VERIFY_TOKEN() { return clean('WHATSAPP_VERIFY_TOKEN', ''); },
  get WHATSAPP_BUSINESS_NUMBER() { return clean('WHATSAPP_BUSINESS_NUMBER', '923404942126'); },
  get WHATSAPP_ADMIN_RECIPIENT() { return clean('WHATSAPP_ADMIN_RECIPIENT', ''); },
  get WHATSAPP_DEFAULT_TEMPLATE() { return clean('WHATSAPP_DEFAULT_TEMPLATE', 'hello_world'); },

  // Payments
  get STRIPE_SECRET_KEY() { return clean('STRIPE_SECRET_KEY', ''); },
  get STRIPE_PUBLISHABLE_KEY() { return clean('STRIPE_PUBLISHABLE_KEY', ''); },
  get STRIPE_WEBHOOK_SECRET() { return clean('STRIPE_WEBHOOK_SECRET', ''); },

  get PAYPAL_CLIENT_ID() { return clean('PAYPAL_CLIENT_ID', ''); },
  get PAYPAL_CLIENT_SECRET() { return clean('PAYPAL_CLIENT_SECRET', ''); },
  get PAYPAL_MODE() { return clean('PAYPAL_MODE', 'sandbox').toLowerCase(); },

  get PAYONEER_PAYMENT_REQUEST_BASE_URL() { return clean('PAYONEER_PAYMENT_REQUEST_BASE_URL', ''); },
  get PAYONEER_RECIPIENT_EMAIL() { return clean('PAYONEER_RECIPIENT_EMAIL', ''); },

  get JAZZCASH_MERCHANT_ID() { return clean('JAZZCASH_MERCHANT_ID', ''); },
  get JAZZCASH_PASSWORD() { return clean('JAZZCASH_PASSWORD', ''); },
  get JAZZCASH_INTEGRITY_SALT() { return clean('JAZZCASH_INTEGRITY_SALT', ''); },
  get JAZZCASH_MODE() { return clean('JAZZCASH_MODE', 'sandbox').toLowerCase(); },

  get EASYPAISA_STORE_ID() { return clean('EASYPAISA_STORE_ID', ''); },
  get EASYPAISA_HASH_KEY() { return clean('EASYPAISA_HASH_KEY', ''); },
  get EASYPAISA_MODE() { return clean('EASYPAISA_MODE', 'sandbox').toLowerCase(); },

  // AI
  get OPENAI_API_KEY() { return clean('OPENAI_API_KEY', ''); },
  get OPENAI_MODEL() { return clean('OPENAI_MODEL', 'gpt-4o-mini'); },
  get GEMINI_API_KEY() { return clean('GEMINI_API_KEY', ''); },
  get GEMINI_MODEL() { return clean('GEMINI_MODEL', 'gemini-2.0-flash'); },

  // Supabase
  get SUPABASE_URL() { return clean('SUPABASE_URL', '').replace(/\/+$/, ''); },
  get SUPABASE_SERVICE_ROLE_KEY() { return clean('SUPABASE_SERVICE_ROLE_KEY', ''); },
  get SUPABASE_ANON_KEY() { return clean('SUPABASE_ANON_KEY', ''); },

  // n8n
  get N8N_WEBHOOK_URL() { return clean('N8N_WEBHOOK_URL', ''); },
  get N8N_WEBHOOK_SECRET() { return clean('N8N_WEBHOOK_SECRET', ''); },
  get N8N_INBOUND_SECRET() { return clean('N8N_INBOUND_SECRET', ''); },

  // ClickUp
  get CLICKUP_API_TOKEN() { return clean('CLICKUP_API_TOKEN', ''); },
  get CLICKUP_LIST_ID() { return clean('CLICKUP_LIST_ID', ''); },

  // Jira
  get JIRA_BASE_URL() { return clean('JIRA_BASE_URL', ''); },
  get JIRA_EMAIL() { return clean('JIRA_EMAIL', ''); },
  get JIRA_API_TOKEN() { return clean('JIRA_API_TOKEN', ''); },
  get JIRA_PROJECT_KEY() { return clean('JIRA_PROJECT_KEY', ''); },
  get JIRA_ISSUE_TYPE() { return clean('JIRA_ISSUE_TYPE', 'Task'); },

  // Analytics
  get GA4_MEASUREMENT_ID() { return clean('GA4_MEASUREMENT_ID', ''); },
  get GTM_CONTAINER_ID() { return clean('GTM_CONTAINER_ID', ''); },
  get META_PIXEL_ID() { return clean('META_PIXEL_ID', ''); },
  get GSC_VERIFICATION_TOKEN() { return clean('GSC_VERIFICATION_TOKEN', ''); },
};

function missingVars(pairs) {
  return pairs.filter(([, val]) => !isRealSecret(val)).map(([key]) => key);
}

function getIntegrationStatus() {
  const appwriteClientReady = isRealSecret(config.APPWRITE_ENDPOINT) && isRealSecret(config.APPWRITE_PROJECT_ID);
  const appwriteServerReady = appwriteClientReady && isRealSecret(config.APPWRITE_API_KEY);

  const resendReady = isRealSecret(config.RESEND_API_KEY);
  const sendgridReady = isRealSecret(config.SENDGRID_API_KEY);
  const smtpReady = isRealSecret(config.SMTP_HOST) && isRealSecret(config.SMTP_USER) && isRealSecret(config.SMTP_PASS);

  const whatsappReady = isRealSecret(config.WHATSAPP_PHONE_NUMBER_ID) && isRealSecret(config.WHATSAPP_ACCESS_TOKEN);
  const stripeReady = isRealSecret(config.STRIPE_SECRET_KEY);
  const paypalReady = isRealSecret(config.PAYPAL_CLIENT_ID) && isRealSecret(config.PAYPAL_CLIENT_SECRET);
  const payoneerReady = isRealSecret(config.PAYONEER_PAYMENT_REQUEST_BASE_URL) && isRealSecret(config.PAYONEER_RECIPIENT_EMAIL);
  const jazzcashReady = isRealSecret(config.JAZZCASH_MERCHANT_ID) && isRealSecret(config.JAZZCASH_PASSWORD) && isRealSecret(config.JAZZCASH_INTEGRITY_SALT);
  const easypaisaReady = isRealSecret(config.EASYPAISA_STORE_ID) && isRealSecret(config.EASYPAISA_HASH_KEY);

  const openaiReady = isRealSecret(config.OPENAI_API_KEY);
  const geminiReady = isRealSecret(config.GEMINI_API_KEY);
  const supabaseReady = isRealSecret(config.SUPABASE_URL) && isRealSecret(config.SUPABASE_SERVICE_ROLE_KEY);
  const n8nReady = isRealSecret(config.N8N_WEBHOOK_URL);
  const clickupReady = isRealSecret(config.CLICKUP_API_TOKEN) && isRealSecret(config.CLICKUP_LIST_ID);
  const jiraReady = isRealSecret(config.JIRA_BASE_URL) && isRealSecret(config.JIRA_EMAIL) && isRealSecret(config.JIRA_API_TOKEN) && isRealSecret(config.JIRA_PROJECT_KEY);
  const analyticsConfigured = Boolean(config.GA4_MEASUREMENT_ID || config.GTM_CONTAINER_ID || config.META_PIXEL_ID || config.GSC_VERIFICATION_TOKEN);

  return {
    supabase: {
      name: 'Supabase PostgreSQL & Vector RAG',
      category: 'database',
      configured: supabaseReady,
      mode: supabaseReady ? 'live' : 'pending_configuration',
      missing_vars: missingVars([
        ['SUPABASE_URL', config.SUPABASE_URL],
        ['SUPABASE_SERVICE_ROLE_KEY', config.SUPABASE_SERVICE_ROLE_KEY],
      ]),
      notes: 'Powers centralized conversation memory, RAG knowledge search, leads, and customer project verification.',
    },
    appwrite: {
      name: 'Appwrite Auth, Database & Storage',
      category: 'backend',
      configured: appwriteClientReady,
      server_sync_configured: appwriteServerReady,
      mode: appwriteServerReady ? 'live' : (appwriteClientReady ? 'auth_only' : 'pending_configuration'),
      missing_vars: missingVars([
        ['APPWRITE_ENDPOINT', config.APPWRITE_ENDPOINT],
        ['APPWRITE_PROJECT_ID', config.APPWRITE_PROJECT_ID],
        ['APPWRITE_API_KEY', config.APPWRITE_API_KEY],
      ]),
      notes: 'Configure Google OAuth 2.0 in Appwrite Console -> Auth -> Settings -> OAuth2 Providers.',
    },
    email: {
      name: 'Transactional Email (Resend / SendGrid / SMTP)',
      category: 'communication',
      configured: resendReady || sendgridReady || smtpReady,
      active_provider: resendReady ? 'resend' : (sendgridReady ? 'sendgrid' : (smtpReady ? 'smtp' : null)),
      mode: (resendReady || sendgridReady || smtpReady) ? 'live' : 'pending_configuration',
      missing_vars: (resendReady || sendgridReady || smtpReady) ? [] : ['RESEND_API_KEY (or SENDGRID_API_KEY or SMTP_USER + SMTP_PASS)'],
      notes: 'Supports Resend API (recommended), SendGrid API, or Gmail/Hostinger SMTP.',
    },
    whatsapp: {
      name: 'WhatsApp Business Cloud API',
      category: 'communication',
      configured: whatsappReady,
      mode: whatsappReady ? 'live' : 'pending_configuration',
      business_number: config.WHATSAPP_BUSINESS_NUMBER,
      missing_vars: missingVars([
        ['WHATSAPP_PHONE_NUMBER_ID', config.WHATSAPP_PHONE_NUMBER_ID],
        ['WHATSAPP_ACCESS_TOKEN', config.WHATSAPP_ACCESS_TOKEN],
      ]),
      notes: 'Meta Graph API credentials required for automated template/text messages. Direct click-to-chat link remains active.',
    },
    openai: {
      name: 'OpenAI API',
      category: 'ai',
      configured: openaiReady,
      model: config.OPENAI_MODEL,
      mode: openaiReady ? 'live' : 'pending_configuration',
      missing_vars: openaiReady ? [] : ['OPENAI_API_KEY'],
      notes: 'Powers AI chatbot, lead qualification, reply drafting, and requirement assistant server-side.',
    },
    gemini: {
      name: 'Google Gemini API',
      category: 'ai',
      configured: geminiReady,
      model: config.GEMINI_MODEL,
      mode: geminiReady ? 'live' : 'pending_configuration',
      missing_vars: geminiReady ? [] : ['GEMINI_API_KEY'],
      notes: 'Powers server-side Gemini AI inference as primary or fallback LLM provider.',
    },
    n8n: {
      name: 'n8n Workflow Automation Webhooks',
      category: 'automation',
      configured: n8nReady,
      mode: n8nReady ? 'live' : 'pending_configuration',
      missing_vars: n8nReady ? [] : ['N8N_WEBHOOK_URL'],
      notes: 'Fires HMAC-SHA256 signed JSON events for new inquiries, lead updates, project milestones, and payments.',
    },
    clickup: {
      name: 'ClickUp Task & Lead Sync',
      category: 'project_management',
      configured: clickupReady,
      mode: clickupReady ? 'live' : 'pending_configuration',
      missing_vars: missingVars([
        ['CLICKUP_API_TOKEN', config.CLICKUP_API_TOKEN],
        ['CLICKUP_LIST_ID', config.CLICKUP_LIST_ID],
      ]),
      notes: 'Automatically creates ClickUp tasks in your delivery list for incoming project inquiries.',
    },
    jira: {
      name: 'Jira Cloud Engineering Tracker',
      category: 'project_management',
      configured: jiraReady,
      mode: jiraReady ? 'live' : 'pending_configuration',
      missing_vars: missingVars([
        ['JIRA_BASE_URL', config.JIRA_BASE_URL],
        ['JIRA_EMAIL', config.JIRA_EMAIL],
        ['JIRA_API_TOKEN', config.JIRA_API_TOKEN],
        ['JIRA_PROJECT_KEY', config.JIRA_PROJECT_KEY],
      ]),
      notes: 'Mirrors qualified leads and project briefs into Atlassian Jira Cloud issues.',
    },
    stripe: {
      name: 'Stripe Payments',
      category: 'payments',
      configured: stripeReady,
      mode: stripeReady ? (config.STRIPE_SECRET_KEY.startsWith('sk_test_') ? 'sandbox' : 'live') : 'pending_configuration',
      missing_vars: missingVars([
        ['STRIPE_SECRET_KEY', config.STRIPE_SECRET_KEY],
        ['STRIPE_WEBHOOK_SECRET', config.STRIPE_WEBHOOK_SECRET],
      ]),
      notes: 'International card checkout, webhooks, and refunds. Requires Stripe account activation & webhook secret.',
    },
    paypal: {
      name: 'PayPal Checkout',
      category: 'payments',
      configured: paypalReady,
      mode: paypalReady ? config.PAYPAL_MODE : 'pending_configuration',
      missing_vars: missingVars([
        ['PAYPAL_CLIENT_ID', config.PAYPAL_CLIENT_ID],
        ['PAYPAL_CLIENT_SECRET', config.PAYPAL_CLIENT_SECRET],
      ]),
      notes: 'Supports PayPal Sandbox & Live Orders API + capture & refunds.',
    },
    payoneer: {
      name: 'Payoneer Payment Requests',
      category: 'payments',
      configured: payoneerReady,
      mode: payoneerReady ? 'configured_links' : 'pending_configuration',
      missing_vars: missingVars([
        ['PAYONEER_PAYMENT_REQUEST_BASE_URL', config.PAYONEER_PAYMENT_REQUEST_BASE_URL],
        ['PAYONEER_RECIPIENT_EMAIL', config.PAYONEER_RECIPIENT_EMAIL],
      ]),
      notes: 'Generates tracked Payoneer payment request links & invoice references.',
    },
    jazzcash: {
      name: 'JazzCash Merchant Gateway (Pakistan)',
      category: 'payments',
      configured: jazzcashReady,
      mode: jazzcashReady ? config.JAZZCASH_MODE : 'pending_configuration',
      missing_vars: missingVars([
        ['JAZZCASH_MERCHANT_ID', config.JAZZCASH_MERCHANT_ID],
        ['JAZZCASH_PASSWORD', config.JAZZCASH_PASSWORD],
        ['JAZZCASH_INTEGRITY_SALT', config.JAZZCASH_INTEGRITY_SALT],
      ]),
      notes: 'Requires JazzCash Merchant Portal approval & Integrity Salt for HMAC-SHA256 hosted checkout.',
    },
    easypaisa: {
      name: 'Easypaisa Merchant Gateway (Pakistan)',
      category: 'payments',
      configured: easypaisaReady,
      mode: easypaisaReady ? config.EASYPAISA_MODE : 'pending_configuration',
      missing_vars: missingVars([
        ['EASYPAISA_STORE_ID', config.EASYPAISA_STORE_ID],
        ['EASYPAISA_HASH_KEY', config.EASYPAISA_HASH_KEY],
      ]),
      notes: 'Requires Easypaisa Merchant Store ID & Hash Key for sandbox/live transaction signing.',
    },
    analytics: {
      name: 'GA4, GTM, Google Search Console & Meta Pixel',
      category: 'marketing',
      configured: analyticsConfigured,
      mode: (config.GA4_MEASUREMENT_ID || config.GTM_CONTAINER_ID || config.META_PIXEL_ID) ? 'consent_gated' : 'pending_configuration',
      missing_vars: [
        ['GA4_MEASUREMENT_ID', config.GA4_MEASUREMENT_ID],
        ['GTM_CONTAINER_ID', config.GTM_CONTAINER_ID],
        ['META_PIXEL_ID', config.META_PIXEL_ID],
        ['GSC_VERIFICATION_TOKEN', config.GSC_VERIFICATION_TOKEN],
      ].filter(([, v]) => !v).map(([k]) => k),
      notes: 'Loaded only after explicit visitor analytics consent.',
    },
  };
}

module.exports = { config, isRealSecret, getIntegrationStatus };
