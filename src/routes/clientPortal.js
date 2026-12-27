'use strict';

/**
 * DEVNEXUS TECH — Authenticated Client Dashboard APIs.
 * Strictly scoped to req.currentUser.id and req.currentUser.email.
 */

const express = require('express');
const {
  all,
  get,
  run,
  nowIso,
  serializeInquiry,
  serializeProject,
  serializeInvoice,
  serializeCommLog,
  serializeClient,
} = require('../db');
const { requireAuth, sanitizeText } = require('../security');

const router = express.Router();

router.get('/dashboard', requireAuth, async (req, res) => {
  const user = req.currentUser;
  const [inquiries, projects, invoices, notifications, clientRec] = await Promise.all([
    all('SELECT * FROM inquiries WHERE user_id = ? OR email = ? ORDER BY created_at DESC', [user.id, user.email]),
    all('SELECT * FROM projects WHERE appwrite_user_id = ? OR client_email = ? ORDER BY updated_at DESC', [user.id, user.email]),
    all('SELECT * FROM invoices WHERE client_email = ? ORDER BY created_at DESC', [user.email]),
    all('SELECT * FROM communication_logs WHERE client_email = ? ORDER BY created_at DESC LIMIT 15', [user.email]),
    get('SELECT * FROM clients WHERE appwrite_user_id = ? OR email = ?', [user.id, user.email]),
  ]);

  return res.json({
    success: true,
    profile: serializeClient(clientRec),
    inquiries: inquiries.map((i) => serializeInquiry(i, false)),
    projects: projects.map((p) => serializeProject(p, false)),
    invoices: invoices.map(serializeInvoice),
    notifications: notifications.map(serializeCommLog),
  });
});

router.patch('/profile', requireAuth, async (req, res) => {
  const user = req.currentUser;
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  let clientRec = await get('SELECT * FROM clients WHERE appwrite_user_id = ? OR email = ?', [user.id, user.email]);

  if (!clientRec) {
    await run(
      `INSERT INTO clients (appwrite_user_id, full_name, email, phone, company_name, country, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        user.name || user.email.split('@')[0],
        user.email,
        'phone' in data ? sanitizeText(data.phone, 40) : null,
        'company_name' in data ? sanitizeText(data.company_name, 140) : null,
        'country' in data ? sanitizeText(data.country, 80) : null,
        'Active',
        nowIso(),
      ]
    );
  } else {
    await run(
      'UPDATE clients SET phone = ?, company_name = ?, country = ? WHERE id = ?',
      [
        'phone' in data ? sanitizeText(data.phone, 40) : clientRec.phone,
        'company_name' in data ? sanitizeText(data.company_name, 140) : clientRec.company_name,
        'country' in data ? sanitizeText(data.country, 80) : clientRec.country,
        clientRec.id,
      ]
    );
  }

  clientRec = await get('SELECT * FROM clients WHERE appwrite_user_id = ? OR email = ?', [user.id, user.email]);
  return res.json({ success: true, profile: serializeClient(clientRec) });
});

module.exports = router;
