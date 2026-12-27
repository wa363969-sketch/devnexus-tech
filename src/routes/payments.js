'use strict';

/**
 * DEVNEXUS TECH — Payment Gateways & Checkout Routes.
 */

const express = require('express');
const { get, run, nowIso } = require('../db');
const { requireAuth, requireAdmin, sanitizeText, logAudit } = require('../security');
const {
  getPaymentProvidersStatus,
  createStripeCheckout,
  createPaypalOrder,
  createPayoneerRequestLink,
  buildJazzcashCheckoutPayload,
  buildEasypaisaCheckoutPayload,
  refundPayment,
} = require('../services/paymentService');

const router = express.Router();

router.get('/providers', (_req, res) => {
  return res.json({ success: true, providers: getPaymentProvidersStatus() });
});

router.post('/checkout', requireAuth, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const invoiceId = parseInt(body.invoice_id, 10);
  const provider = sanitizeText(body.provider, 30).toLowerCase();
  const origin = sanitizeText(
    body.return_origin || `${req.protocol}://${req.get('host')}`,
    200
  ).replace(/\/+$/, '');

  if (!invoiceId || !provider) {
    return res.status(400).json({ success: false, error: 'invoice_id and provider are required.' });
  }

  const invoice = await get('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
  if (!invoice) return res.status(404).json({ success: false, error: 'Invoice not found.' });

  const user = req.currentUser;
  if (!user.is_admin && invoice.client_email !== user.email) {
    return res.status(403).json({ success: false, error: 'Unauthorized access to this invoice.' });
  }
  if (String(invoice.status).toLowerCase() === 'paid') {
    return res.status(400).json({ success: false, error: 'Invoice is already paid.' });
  }

  const successUrl = `${origin}/dashboard?payment=success&invoice=${encodeURIComponent(invoice.invoice_number)}`;
  const cancelUrl = `${origin}/dashboard?payment=cancelled&invoice=${encodeURIComponent(invoice.invoice_number)}`;

  let result;
  if (provider === 'stripe') result = await createStripeCheckout(invoice, successUrl, cancelUrl);
  else if (provider === 'paypal') result = await createPaypalOrder(invoice, successUrl, cancelUrl);
  else if (provider === 'payoneer') result = createPayoneerRequestLink(invoice);
  else if (provider === 'jazzcash') result = buildJazzcashCheckoutPayload(invoice, `${origin}/api/webhooks/jazzcash`);
  else if (provider === 'easypaisa') result = buildEasypaisaCheckoutPayload(invoice, `${origin}/api/webhooks/easypaisa`);
  else return res.status(400).json({ success: false, error: `Unknown payment provider '${provider}'.` });

  if (result.configured === false) {
    return res.status(422).json({ success: false, configured: false, message: result.error });
  }
  if (!result.ok) {
    return res.status(502).json({ success: false, error: result.error || 'Payment initiation failed.' });
  }

  await run(
    'UPDATE invoices SET provider = ?, provider_session_id = ?, payment_url = ? WHERE id = ?',
    [provider, result.session_id || invoice.provider_session_id, result.checkout_url || invoice.payment_url, invoice.id]
  );
  await run(
    `INSERT INTO payment_transactions (invoice_id, provider, external_id, amount, currency, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [invoice.id, provider, result.session_id || null, invoice.amount, invoice.currency, 'initiated', nowIso()]
  );

  await logAudit(req, 'payment_checkout_initiated', `invoice:${invoice.id}`, { provider }, user);
  return res.json({ success: true, ...result });
});

router.post('/refund', requireAdmin, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const provider = sanitizeText(body.provider, 30).toLowerCase();
  const externalId = sanitizeText(body.external_id, 180);
  const amount = body.amount;

  if (!provider || !externalId) {
    return res.status(400).json({ success: false, error: 'provider and external_id are required.' });
  }

  const result = await refundPayment(provider, externalId, amount);
  if (!result.ok) {
    const code = result.configured === false ? 422 : 400;
    return res.status(code).json({ success: false, ...result });
  }

  await run(
    `INSERT INTO payment_transactions (provider, external_id, amount, currency, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [provider, result.refund_id || externalId, Number(amount || 0), 'USD', 'refunded', nowIso()]
  );
  await logAudit(req, 'payment_refunded', `payment:${externalId}`, { provider });
  return res.json({ success: true, ...result });
});

module.exports = router;
