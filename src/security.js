'use strict';

/**
 * DEVNEXUS TECH — Security Middleware, Rate Limiting, Auth Verification & Audit Logging.
 */

const crypto = require('crypto');
const { config } = require('./config');
const { run, nowIso } = require('./db');

const EMAIL_REGEX = /^[\w.+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
const rateBuckets = new Map();

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

function sanitizeText(value, maxLen = 2000) {
  if (value === null || value === undefined) return '';
  let text = String(value).trim();
  // Strip null bytes and non-printable control characters except \n, \r, \t
  text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return text.slice(0, maxLen);
}

function isValidEmail(email) {
  return Boolean(email && email.length <= 150 && EMAIL_REGEX.test(email));
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyHmacSignature(payloadBuffer, signature, secret) {
  if (!secret || !signature || !payloadBuffer) return false;
  const cleaned = String(signature).replace(/^sha256=/i, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(payloadBuffer).digest('hex');
  return safeEqual(expected, cleaned);
}

function rateLimit({ maxRequests = 30, windowSeconds = 60, scope = 'global' } = {}) {
  return (req, res, next) => {
    const now = Date.now() / 1000;
    const ip = getClientIp(req);
    const key = `${scope}:${ip}`;
    const cutoff = now - windowSeconds;
    let bucket = rateBuckets.get(key) || [];
    bucket = bucket.filter((ts) => ts >= cutoff);

    if (bucket.length >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil(windowSeconds - (now - bucket[0])));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        success: false,
        message: 'Rate limit exceeded. Please wait before retrying.',
        retry_after_seconds: retryAfter,
      });
    }

    bucket.push(now);
    rateBuckets.set(key, bucket);
    // Periodic cleanup cap
    if (rateBuckets.size > 5000) {
      for (const [k, arr] of rateBuckets.entries()) {
        if (!arr.length || arr[arr.length - 1] < cutoff) rateBuckets.delete(k);
      }
    }
    return next();
  };
}

async function logAudit(req, action, resource, details = {}, actor = null) {
  try {
    const user = actor || req?.currentUser || {};
    await run(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, resource, details_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id || null,
        user.email || null,
        user.role || 'anonymous',
        String(action).slice(0, 100),
        String(resource).slice(0, 120),
        JSON.stringify(details || {}),
        (req ? getClientIp(req) : 'system').slice(0, 50),
        nowIso(),
      ]
    );
  } catch (err) {
    console.warn('[AuditLog warning]', err.message);
  }
}

function extractJwt(req) {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return String(req.headers['x-appwrite-jwt'] || '').trim();
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkAppwriteAdminTeam(userId) {
  if (!(config.APPWRITE_ENDPOINT && config.APPWRITE_PROJECT_ID && config.APPWRITE_API_KEY && config.APPWRITE_ADMIN_TEAM_ID)) {
    return false;
  }
  try {
    const url = `${config.APPWRITE_ENDPOINT}/teams/${encodeURIComponent(config.APPWRITE_ADMIN_TEAM_ID)}/memberships`;
    const res = await fetchWithTimeout(url, {
      headers: {
        'X-Appwrite-Project': config.APPWRITE_PROJECT_ID,
        'X-Appwrite-Key': config.APPWRITE_API_KEY,
      },
    }, 6000);
    if (!res.ok) return false;
    const data = await res.json();
    const memberships = data.memberships || [];
    return memberships.some((m) => m.userId === userId && m.confirm);
  } catch {
    return false;
  }
}

/**
 * Verifies a frontend Appwrite JWT cryptographically via Appwrite's /account endpoint.
 * Admin access ONLY comes from server-trusted signals:
 *   1. Appwrite user label 'admin'
 *   2. Appwrite Admin Team membership
 *   3. Server-side ADMIN_EMAILS allowlist (requires verified email)
 */
async function verifyAppwriteJwt(jwtToken) {
  if (!jwtToken) return { user: null, error: 'Missing authentication token.' };
  if (!(config.APPWRITE_ENDPOINT && config.APPWRITE_PROJECT_ID)) {
    return { user: null, error: 'Appwrite server environment is not configured.' };
  }

  try {
    const res = await fetchWithTimeout(`${config.APPWRITE_ENDPOINT}/account`, {
      headers: {
        'X-Appwrite-Project': config.APPWRITE_PROJECT_ID,
        'X-Appwrite-JWT': jwtToken,
      },
    }, 8000);

    if (res.status === 401) {
      return { user: null, error: 'Invalid or expired session token.' };
    }
    if (!res.ok) {
      return { user: null, error: `Appwrite verification returned HTTP ${res.status}.` };
    }

    const accountData = await res.json();
    const userId = accountData.$id || '';
    const email = String(accountData.email || '').trim().toLowerCase();
    const emailVerified = Boolean(accountData.emailVerification);
    const labels = (accountData.labels || []).map((l) => String(l).toLowerCase());

    const isAdmin =
      labels.includes('admin') ||
      (await checkAppwriteAdminTeam(userId)) ||
      (emailVerified && config.ADMIN_EMAILS.includes(email));

    return {
      user: {
        id: userId,
        name: accountData.name || '',
        email,
        email_verified: emailVerified,
        labels,
        role: isAdmin ? 'admin' : 'client',
        is_admin: isAdmin,
      },
      error: null,
    };
  } catch (err) {
    return { user: null, error: `Could not reach Appwrite authentication endpoint: ${err.message}` };
  }
}

async function requireAuth(req, res, next) {
  const jwtToken = extractJwt(req);
  const { user, error } = await verifyAppwriteJwt(jwtToken);
  if (!user) {
    return res.status(401).json({ success: false, error: error || 'Authentication required.' });
  }
  req.currentUser = user;
  return next();
}

async function requireAdmin(req, res, next) {
  const providedKey = String(req.headers['x-admin-key'] || '').trim();
  if (providedKey && config.ADMIN_API_KEY) {
    if (safeEqual(providedKey, config.ADMIN_API_KEY)) {
      req.currentUser = {
        id: 'admin-key',
        name: 'System Administrator',
        email: config.NOTIFICATION_RECEIVER || 'admin@devnexus-tech.vercel.app',
        role: 'admin',
        is_admin: true,
      };
      return next();
    }
    await logAudit(req, 'admin_auth_failed', req.path, { reason: 'invalid_admin_key' });
    return res.status(403).json({ success: false, error: 'Invalid admin credentials.' });
  }

  const jwtToken = extractJwt(req);
  if (jwtToken) {
    const { user, error } = await verifyAppwriteJwt(jwtToken);
    if (!user) {
      return res.status(401).json({ success: false, error: error || 'Invalid session.' });
    }
    if (!user.is_admin) {
      await logAudit(req, 'admin_access_denied', req.path, { email: user.email }, user);
      return res.status(403).json({
        success: false,
        error: 'Forbidden. Administrator role required.',
      });
    }
    req.currentUser = user;
    return next();
  }

  return res.status(401).json({
    success: false,
    error: 'Administrator authentication required (verified Appwrite admin session or valid X-Admin-Key).',
  });
}

function applySecurityHeaders(req, res, next) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || config.NODE_ENV === 'production';
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://www.googletagmanager.com https://connect.facebook.net; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com data:; " +
      "img-src 'self' data: blob: https:; " +
      "connect-src 'self' https://cloud.appwrite.io https://nyc.cloud.appwrite.io wss://cloud.appwrite.io wss://nyc.cloud.appwrite.io https://vitals.vercel-insights.com https://va.vercel-scripts.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com; " +
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" +
      (isHttps ? '; upgrade-insecure-requests' : '')
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()');
  res.removeHeader('X-Powered-By');
  return next();
}

module.exports = {
  getClientIp,
  sanitizeText,
  isValidEmail,
  safeEqual,
  verifyHmacSignature,
  rateLimit,
  logAudit,
  extractJwt,
  fetchWithTimeout,
  verifyAppwriteJwt,
  requireAuth,
  requireAdmin,
  applySecurityHeaders,
};
