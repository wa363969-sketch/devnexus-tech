'use strict';

/**
 * DEVNEXUS TECH — Auth Verification & Profile Sync Routes.
 */

const express = require('express');
const { config, isRealSecret } = require('../config');
const { get, run, nowIso } = require('../db');
const { verifyAppwriteJwt, sanitizeText, logAudit, rateLimit } = require('../security');
const { syncDocumentToAppwrite } = require('../services/appwriteService');

const router = express.Router();

router.get('/config', (_req, res) => {
  const configured = isRealSecret(config.APPWRITE_ENDPOINT) && isRealSecret(config.APPWRITE_PROJECT_ID);
  return res.json({
    appwrite_configured: configured,
    endpoint: isRealSecret(config.APPWRITE_PROJECT_ID) ? config.APPWRITE_ENDPOINT : null,
    project_id: isRealSecret(config.APPWRITE_PROJECT_ID) ? config.APPWRITE_PROJECT_ID : null,
    google_oauth_supported: true,
    email_password_supported: true,
  });
});

router.post('/session', rateLimit({ maxRequests: 30, windowSeconds: 60, scope: 'auth_session' }), async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  let jwtToken = String(body.jwt || req.headers['x-appwrite-jwt'] || '').trim();
  if (!jwtToken && String(req.headers.authorization || '').toLowerCase().startsWith('bearer ')) {
    jwtToken = String(req.headers.authorization).slice(7).trim();
  }

  const { user, error } = await verifyAppwriteJwt(jwtToken);
  if (!user) return res.status(401).json({ success: false, error: error || 'Invalid Appwrite session.' });

  const provider = sanitizeText(body.provider || 'appwrite', 40);
  const avatarUrl = sanitizeText(body.avatar_url || '', 500);

  let clientRec = await get(
    'SELECT * FROM clients WHERE appwrite_user_id = ? OR email = ?',
    [user.id, user.email]
  );

  if (!clientRec) {
    await run(
      `INSERT INTO clients (appwrite_user_id, full_name, email, auth_provider, avatar_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user.id, user.name || user.email.split('@')[0], user.email, provider, avatarUrl || null, 'Active', nowIso()]
    );
    clientRec = await get('SELECT * FROM clients WHERE appwrite_user_id = ?', [user.id]);
  } else {
    await run(
      `UPDATE clients SET appwrite_user_id = ?, full_name = ?, auth_provider = ?, avatar_url = ? WHERE id = ?`,
      [
        user.id,
        user.name || clientRec.full_name,
        provider || clientRec.auth_provider,
        avatarUrl || clientRec.avatar_url,
        clientRec.id,
      ]
    );
    clientRec = await get('SELECT * FROM clients WHERE id = ?', [clientRec.id]);
  }

  await syncDocumentToAppwrite(
    config.APPWRITE_COLLECTION_PROFILES,
    user.id,
    {
      userId: user.id,
      fullName: clientRec.full_name,
      email: clientRec.email,
      authProvider: clientRec.auth_provider,
      role: user.role,
    },
    [`read("user:${user.id}")`, `update("user:${user.id}")`]
  );

  await logAudit(req, 'auth_session_verified', 'auth/session', { provider, role: user.role }, user);

  return res.json({
    success: true,
    user: {
      ...user,
      auth_provider: clientRec.auth_provider,
      avatar_url: clientRec.avatar_url,
    },
  });
});

module.exports = router;
