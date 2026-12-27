'use strict';

/**
 * DEVNEXUS TECH — Public Routes (Health, Bootstrap Catalog, Portfolio Detail, Contact).
 */

const express = require('express');
const { config, getIntegrationStatus } = require('../config');
const {
  all,
  get,
  run,
  insertReturningId,
  getEngineName,
  nowIso,
  parseJsonSafe,
  boolParam,
  serializeService,
  serializePortfolio,
  serializeTestimonial,
  serializeInquiry,
} = require('../db');
const {
  sanitizeText,
  isValidEmail,
  getClientIp,
  rateLimit,
  verifyAppwriteJwt,
  logAudit,
} = require('../security');
const { sendInquiryEmails } = require('../services/emailService');
const { notifyAdminWhatsapp } = require('../services/whatsappService');
const { dispatchN8nEvent } = require('../services/n8nService');
const { syncInquiryToAppwrite } = require('../services/appwriteService');
const { createClickupInquiryTask } = require('../services/clickupService');
const { createJiraInquiryIssue } = require('../services/jiraService');

const router = express.Router();

async function getSetting(key, fallback = {}) {
  const row = await get('SELECT value_json FROM site_settings WHERE key = ?', [key]);
  if (!row) return fallback;
  return parseJsonSafe(row.value_json, fallback);
}

router.get('/health', async (_req, res) => {
  let dbStatus = 'connected';
  try {
    await get('SELECT 1 AS ok');
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }
  const integrations = getIntegrationStatus();
  const integrationsSummary = {};
  for (const [k, v] of Object.entries(integrations)) {
    integrationsSummary[k] = { configured: v.configured, mode: v.mode };
  }

  return res.json({
    status: dbStatus === 'connected' ? 'healthy' : 'degraded',
    runtime: 'node.js',
    node_version: process.version,
    company: 'DEVNEXUS TECH',
    database: dbStatus,
    engine: getEngineName(),
    integrations_summary: integrationsSummary,
    timestamp: nowIso(),
  });
});

router.get('/public/bootstrap', async (_req, res) => {
  try {
    const [svcRows, portRows, testRows, announcement, contactCfg, seoCfg] = await Promise.all([
      all('SELECT * FROM services_catalog WHERE is_active = ? ORDER BY sort_order ASC', [boolParam(true)]),
      all('SELECT * FROM portfolio_projects ORDER BY sort_order ASC'),
      all('SELECT * FROM testimonials WHERE is_published = ? ORDER BY id ASC', [boolParam(true)]),
      getSetting('announcement', {}),
      getSetting('contact', {}),
      getSetting('seo', {}),
    ]);

    return res.json({
      success: true,
      services: svcRows.map(serializeService),
      portfolio: portRows.map(serializePortfolio),
      testimonials: testRows.map(serializeTestimonial),
      announcement,
      contact: {
        whatsapp_number: contactCfg.whatsapp_number || config.WHATSAPP_BUSINESS_NUMBER,
        email: contactCfg.email || config.NOTIFICATION_RECEIVER,
        company_email: contactCfg.company_email || config.NOTIFICATION_RECEIVER,
        location: contactCfg.location || 'Pakistan & International Remote',
      },
      seo: seoCfg,
      analytics: {
        ga4_measurement_id: config.GA4_MEASUREMENT_ID || null,
        gtm_container_id: config.GTM_CONTAINER_ID || null,
        meta_pixel_id: config.META_PIXEL_ID || null,
        gsc_verification: config.GSC_VERIFICATION_TOKEN || null,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/portfolio/:slug', async (req, res) => {
  const row = await get('SELECT * FROM portfolio_projects WHERE slug = ?', [req.params.slug]);
  if (!row) return res.status(404).json({ success: false, error: 'Project not found.' });
  return res.json({ success: true, project: serializePortfolio(row) });
});

router.post('/contact', rateLimit({ maxRequests: 10, windowSeconds: 300, scope: 'contact' }), async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};

  // Bot honeypot
  if (data._gotcha) {
    return res.json({ success: true, message: 'Inquiry received.' });
  }

  const fullName = sanitizeText(data.full_name, 120);
  const email = sanitizeText(data.email, 150).toLowerCase();
  const phone = sanitizeText(data.phone, 40);
  const companyName = sanitizeText(data.company_name, 140);
  const country = sanitizeText(data.country || 'Pakistan', 80);
  const projectType = sanitizeText(data.project_type, 120);
  const budget = sanitizeText(data.budget || 'To be discussed (Optional)', 80);
  const timeline = sanitizeText(data.timeline, 80);
  const message = sanitizeText(data.message, 4000);
  const source = sanitizeText(data.source || 'contact_form', 60);
  const requirements = data.requirements && typeof data.requirements === 'object' && !Array.isArray(data.requirements)
    ? data.requirements
    : {};

  const errors = {};
  if (fullName.length < 2) errors.full_name = 'Please provide your full name (at least 2 characters).';
  if (!isValidEmail(email)) errors.email = 'Please provide a valid email address.';
  if (!projectType) errors.project_type = 'Please select the service required.';
  if (message.length < 10) errors.message = 'Please provide at least 10 characters describing your project details.';

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed. Please correct the highlighted fields.',
      errors,
    });
  }

  let userId = null;
  let jwtToken = String(req.headers['x-appwrite-jwt'] || '').trim();
  if (!jwtToken && String(req.headers.authorization || '').toLowerCase().startsWith('bearer ')) {
    jwtToken = String(req.headers.authorization).slice(7).trim();
  }
  if (jwtToken) {
    const { user } = await verifyAppwriteJwt(jwtToken);
    if (user) userId = user.id;
  }

  try {
    const ts = nowIso();
    const inquiryId = await insertReturningId(
      `INSERT INTO inquiries
       (user_id, full_name, email, phone, company_name, country, project_type, budget, timeline, message, requirements_json, status, source, client_ip, user_agent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, fullName, email, phone || null, companyName || null, country,
        projectType, budget, timeline || null, message,
        Object.keys(requirements).length ? JSON.stringify(requirements) : null,
        'New', source, getClientIp(req).slice(0, 50),
        sanitizeText(req.headers['user-agent'] || '', 250), ts, ts,
      ]
    );

    const row = await get('SELECT * FROM inquiries WHERE id = ?', [inquiryId]);
    const inquiryObj = serializeInquiry(row, false);

    // Side effects report real honest outcomes
    const [appwriteRes, emailRes, whatsappRes, n8nRes, clickupRes, jiraRes] = await Promise.all([
      syncInquiryToAppwrite(inquiryObj),
      sendInquiryEmails(inquiryObj),
      notifyAdminWhatsapp(inquiryObj),
      dispatchN8nEvent('inquiry.created', inquiryObj),
      createClickupInquiryTask(inquiryObj),
      createJiraInquiryIssue(inquiryObj),
    ]);

    await run(
      `INSERT INTO communication_logs (client_email, channel, direction, subject, summary, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        inquiryObj.email, 'email', 'outbound',
        'Inquiry Confirmation & Admin Alert',
        `Admin email sent=${emailRes.admin_notification.sent}; Client email sent=${emailRes.client_confirmation.sent}`,
        emailRes.admin_notification.sent ? 'sent' : 'pending_config',
        nowIso(),
      ]
    );
    await logAudit(req, 'inquiry_created', `inquiry:${inquiryId}`, { project_type: projectType, source });

    return res.status(201).json({
      success: true,
      message: 'Your project inquiry has been saved to DEVNEXUS TECH. Our engineering team will review it within 24 hours.',
      inquiry_id: Number(inquiryId),
      integrations: {
        database: { saved: true },
        appwrite: appwriteRes,
        email: emailRes,
        whatsapp: whatsappRes,
        n8n: n8nRes,
        clickup: clickupRes,
        jira: jiraRes,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'An unexpected server error occurred while saving your inquiry.',
      error: err.message,
    });
  }
});

module.exports = router;
