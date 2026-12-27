'use strict';

/**
 * DEVNEXUS TECH — Signed Webhook Receivers (Stripe, JazzCash, Easypaisa, WhatsApp, n8n).
 * WhatsApp `wamid` deduplication persists in SQL (`processed_webhooks`) across restarts.
 */

const crypto = require('crypto');
const express = require('express');
const { config, isRealSecret } = require('../config');
const { get, run, nowIso, serializeInvoice } = require('../db');
const { verifyHmacSignature, safeEqual, logAudit } = require('../security');
const { verifyStripeWebhookSignature } = require('../services/paymentService');
const { dispatchN8nEvent } = require('../services/n8nService');

const router = express.Router();

router.post('/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'] || '';
  const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  if (!verifyStripeWebhookSignature(raw, sig)) {
    return res.status(401).json({ error: 'Invalid Stripe signature or webhook secret not configured.' });
  }

  const event = req.body && typeof req.body === 'object' ? req.body : {};
  if (event.type === 'checkout.session.completed') {
    const sessionObj = event.data?.object || {};
    const invId = sessionObj.metadata?.invoice_id || sessionObj.client_reference_id;
    if (invId && /^\d+$/.test(String(invId))) {
      const invoice = await get('SELECT * FROM invoices WHERE id = ?', [parseInt(invId, 10)]);
      if (invoice) {
        const ts = nowIso();
        await run('UPDATE invoices SET status = ?, paid_at = ? WHERE id = ?', ['Paid', ts, invoice.id]);
        await run(
          `INSERT INTO payment_transactions (invoice_id, provider, external_id, amount, currency, status, metadata_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [invoice.id, 'stripe', sessionObj.payment_intent || sessionObj.id || null, invoice.amount, invoice.currency, 'succeeded', JSON.stringify({ event_id: event.id }), ts]
        );
        const updated = await get('SELECT * FROM invoices WHERE id = ?', [invoice.id]);
        await dispatchN8nEvent('payment.confirmed', serializeInvoice(updated));
        await logAudit(req, 'stripe_payment_confirmed', `invoice:${invoice.id}`, { event_id: event.id });
      }
    }
  }
  return res.json({ received: true });
});

router.post('/jazzcash', async (req, res) => {
  if (!isRealSecret(config.JAZZCASH_INTEGRITY_SALT)) {
    return res.status(422).json({ error: 'JazzCash integrity salt not configured.' });
  }
  const formData = req.body && typeof req.body === 'object' ? req.body : {};
  const receivedHash = String(formData.pp_SecureHash || '').toUpperCase();
  const filteredKeys = Object.keys(formData)
    .filter((k) => k !== 'pp_SecureHash' && formData[k] !== '')
    .sort();
  const hashInput = `${config.JAZZCASH_INTEGRITY_SALT}&${filteredKeys.map((k) => String(formData[k])).join('&')}`;
  const expectedHash = crypto.createHmac('sha256', config.JAZZCASH_INTEGRITY_SALT).update(hashInput).digest('hex').toUpperCase();

  if (!receivedHash || !safeEqual(expectedHash, receivedHash)) {
    return res.status(401).json({ error: 'Invalid JazzCash HMAC signature.' });
  }

  const billRef = formData.pp_BillReference;
  const respCode = formData.pp_ResponseCode;
  if (billRef && respCode === '000') {
    const invoice = await get('SELECT * FROM invoices WHERE invoice_number = ?', [billRef]);
    if (invoice) {
      const ts = nowIso();
      await run('UPDATE invoices SET status = ?, paid_at = ? WHERE id = ?', ['Paid', ts, invoice.id]);
      await run(
        `INSERT INTO payment_transactions (invoice_id, provider, external_id, amount, currency, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [invoice.id, 'jazzcash', formData.pp_TxnRefNo || null, invoice.amount, 'PKR', 'succeeded', ts]
      );
      const updated = await get('SELECT * FROM invoices WHERE id = ?', [invoice.id]);
      await dispatchN8nEvent('payment.confirmed', serializeInvoice(updated));
    }
  }
  return res.json({ received: true, response_code: respCode });
});

router.post('/easypaisa', async (req, res) => {
  if (!isRealSecret(config.EASYPAISA_HASH_KEY)) {
    return res.status(422).json({ error: 'Easypaisa hash key not configured.' });
  }
  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  const orderRef = payload.orderRefNumber || payload.orderRefNum;
  const status = String(payload.status || '').toUpperCase();
  if (orderRef && ['0000', 'PAID', 'SUCCESS'].includes(status)) {
    const invoice = await get('SELECT * FROM invoices WHERE invoice_number = ?', [orderRef]);
    if (invoice) {
      const ts = nowIso();
      await run('UPDATE invoices SET status = ?, paid_at = ? WHERE id = ?', ['Paid', ts, invoice.id]);
      await run(
        `INSERT INTO payment_transactions (invoice_id, provider, external_id, amount, currency, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [invoice.id, 'easypaisa', payload.transactionId || null, invoice.amount, 'PKR', 'succeeded', ts]
      );
      const updated = await get('SELECT * FROM invoices WHERE id = ?', [invoice.id]);
      await dispatchN8nEvent('payment.confirmed', serializeInvoice(updated));
    }
  }
  return res.json({ received: true });
});

router.get('/whatsapp', (req, res) => {
  const mode = String(req.query['hub.mode'] || '');
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = String(req.query['hub.challenge'] || '');
  if (mode === 'subscribe' && config.WHATSAPP_VERIFY_TOKEN && safeEqual(token, config.WHATSAPP_VERIFY_TOKEN)) {
    return res.status(200).type('text/plain').send(challenge);
  }
  return res.status(403).json({ error: 'Verification failed.' });
});

router.post('/whatsapp', async (req, res) => {
  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  let wamid = null;
  try {
    wamid = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id || null;
  } catch {
    wamid = null;
  }

  if (wamid) {
    const existing = await get('SELECT external_id FROM processed_webhooks WHERE external_id = ?', [wamid]);
    if (existing) {
      return res.json({ status: 'duplicate_skipped', wamid });
    }
    await run(
      'INSERT INTO processed_webhooks (external_id, channel, received_at) VALUES (?, ?, ?)',
      [wamid, 'whatsapp', nowIso()]
    );
  }

  await run(
    `INSERT INTO communication_logs (client_email, channel, direction, subject, summary, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      'whatsapp-webhook@system.local',
      'whatsapp',
      'inbound',
      'Meta Cloud API Webhook Event',
      JSON.stringify(payload).slice(0, 1500),
      'received',
      nowIso(),
    ]
  );

  return res.json({ status: 'ok' });
});

router.post('/n8n', async (req, res) => {
  if (!isRealSecret(config.N8N_INBOUND_SECRET)) {
    return res.status(422).json({ error: 'N8N_INBOUND_SECRET is not configured.' });
  }
  const sig = String(req.headers['x-devnexus-signature'] || '');
  const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  if (!verifyHmacSignature(raw, sig, config.N8N_INBOUND_SECRET)) {
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = body.action;
  if (action === 'update_inquiry_status' && body.inquiry_id && body.status) {
    await run(
      'UPDATE inquiries SET status = ?, updated_at = ? WHERE id = ?',
      [String(body.status).slice(0, 40), nowIso(), parseInt(body.inquiry_id, 10)]
    );
  }
  await logAudit(req, 'n8n_inbound_executed', 'webhooks/n8n', { action });
  return res.json({ success: true, action });
});

module.exports = router;
