'use strict';

/**
 * DEVNEXUS TECH — Production Node.js Express Backend & Static SPA Server.
 * Ready for Hostinger Node.js Web App (Node.js 20+ / 22.x / 24.x / 26.x).
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const { config } = require('./config');
const { initDb, closeDb } = require('./db');
const { seedDefaults } = require('./seed');
const { applySecurityHeaders } = require('./security');

const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const clientPortalRoutes = require('./routes/clientPortal');
const aiRoutes = require('./routes/ai');
const paymentsRoutes = require('./routes/payments');
const webhooksRoutes = require('./routes/webhooks');
const adminRoutes = require('./routes/admin');

function resolveDistDir() {
  const rootDist = path.join(config.ROOT_DIR, 'dist');
  if (fs.existsSync(path.join(rootDist, 'index.html'))) return rootDist;
  const clientDist = path.join(config.ROOT_DIR, 'client', 'dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) return clientDist;
  return null;
}

async function createApp() {
  await initDb();
  await seedDefaults();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers across all routes & static assets
  app.use(applySecurityHeaders);

  // CORS (strict allowlist in production; open for local dev)
  const isProd = config.NODE_ENV === 'production' || config.FLASK_ENV === 'production';
  const allowedOrigins = config.ALLOWED_ORIGINS;
  app.use(
    '/api',
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true); // same-origin / curl / webhooks
        if (!isProd) return callback(null, true);
        if (allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Appwrite-JWT', 'X-Admin-Key', 'Stripe-Signature', 'X-Devnexus-Signature'],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    })
  );

  // Body parsing with rawBody preserved for webhook HMAC-SHA256 verification
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  // Mount API routes
  app.use('/api', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/client', clientPortalRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/webhooks', webhooksRoutes);
  app.use('/api/admin', adminRoutes);

  // Explicit 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // Serve built React/Vite frontend + SPA history fallback
  const distDir = resolveDistDir();
  if (distDir) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
        fallthrough: false,
      })
    );
    app.use(express.static(distDir, { index: false }));

    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, error: 'API endpoint not found.' });
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'DEVNEXUS TECH Node.js Backend API',
        status: 'running',
        endpoints: ['/api/health', '/api/public/bootstrap', '/api/contact', '/api/auth/session', '/api/ai/chat', '/api/admin/analytics'],
      });
    });
  }

  // Error handler (never leak stack traces in production)
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, error: 'Malformed JSON body.' });
    }
    const status = err?.status || 500;
    const message = isProd ? 'An unexpected server error occurred.' : (err?.message || 'Internal server error.');
    console.error('[Server Error]', err?.message || err);
    return res.status(status).json({ success: false, error: message });
  });

  return app;
}

if (require.main === module) {
  let server;
  createApp()
    .then((app) => {
      server = app.listen(config.PORT, '0.0.0.0', () => {
        console.log(`[DEVNEXUS TECH] Node.js server listening on port ${config.PORT} (env=${config.NODE_ENV})`);
      });
    })
    .catch((err) => {
      console.error('[DEVNEXUS TECH] Fatal startup error:', err);
      process.exit(1);
    });

  const shutdown = async () => {
    console.log('[DEVNEXUS TECH] Shutting down gracefully...');
    if (server) server.close();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createApp };
