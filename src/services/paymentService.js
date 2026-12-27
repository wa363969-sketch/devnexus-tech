'use strict';

/**
 * DEVNEXUS TECH — Payment Gateways Service (Stripe, PayPal, Payoneer, JazzCash, Easypaisa).
 * Strictly refuses to fake configured states or payment completions when credentials are absent.
 */

const crypto = require('crypto');
const { config, isRealSecret } = require('../config');
const { safeEqual, fetchWithTimeout } = require('../security');

function missing(pairs) {
  return pairs.filter(([, v]) => !isRealSecret(v)).map(([k]) => k);
}

function getPaymentProvidersStatus() {
  const stripeOk = isRealSecret(config.STRIPE_SECRET_KEY);
  const paypalOk = isRealSecret(config.PAYPAL_CLIENT_ID) && isRealSecret(config.PAYPAL_CLIENT_SECRET);
  const payoneerOk = isRealSecret(config.PAYONEER_PAYMENT_REQUEST_BASE_URL) && isRealSecret(config.PAYONEER_RECIPIENT_EMAIL);
  const jazzOk = isRealSecret(config.JAZZCASH_MERCHANT_ID) && isRealSecret(config.JAZZCASH_PASSWORD) && isRealSecret(config.JAZZCASH_INTEGRITY_SALT);
  const easyOk = isRealSecret(config.EASYPAISA_STORE_ID) && isRealSecret(config.EASYPAISA_HASH_KEY);

  return {
    stripe: {
      id: 'stripe',
      name: 'Stripe',
      region: 'International (Cards, Apple Pay, Google Pay)',
      currencies: ['USD', 'GBP', 'EUR', 'CAD', 'AUD'],
      configured: stripeOk,
      mode: stripeOk ? (config.STRIPE_SECRET_KEY.startsWith('sk_test_') ? 'sandbox' : 'live') : 'pending_configuration',
      supports_refunds: true,
      missing_vars: missing([
        ['STRIPE_SECRET_KEY', config.STRIPE_SECRET_KEY],
        ['STRIPE_WEBHOOK_SECRET', config.STRIPE_WEBHOOK_SECRET],
      ]),
    },
    paypal: {
      id: 'paypal',
      name: 'PayPal',
      region: 'International',
      currencies: ['USD', 'GBP', 'EUR', 'CAD', 'AUD'],
      configured: paypalOk,
      mode: paypalOk ? config.PAYPAL_MODE : 'pending_configuration',
      supports_refunds: true,
      missing_vars: missing([
        ['PAYPAL_CLIENT_ID', config.PAYPAL_CLIENT_ID],
        ['PAYPAL_CLIENT_SECRET', config.PAYPAL_CLIENT_SECRET],
      ]),
    },
    payoneer: {
      id: 'payoneer',
      name: 'Payoneer Payment Request',
      region: 'International B2B',
      currencies: ['USD', 'GBP', 'EUR'],
      configured: payoneerOk,
      mode: payoneerOk ? 'configured_links' : 'pending_configuration',
      supports_refunds: false,
      missing_vars: missing([
        ['PAYONEER_PAYMENT_REQUEST_BASE_URL', config.PAYONEER_PAYMENT_REQUEST_BASE_URL],
        ['PAYONEER_RECIPIENT_EMAIL', config.PAYONEER_RECIPIENT_EMAIL],
      ]),
    },
    jazzcash: {
      id: 'jazzcash',
      name: 'JazzCash',
      region: 'Pakistan (PKR)',
      currencies: ['PKR'],
      configured: jazzOk,
      mode: jazzOk ? config.JAZZCASH_MODE : 'pending_configuration',
      supports_refunds: false,
      missing_vars: missing([
        ['JAZZCASH_MERCHANT_ID', config.JAZZCASH_MERCHANT_ID],
        ['JAZZCASH_PASSWORD', config.JAZZCASH_PASSWORD],
        ['JAZZCASH_INTEGRITY_SALT', config.JAZZCASH_INTEGRITY_SALT],
      ]),
    },
    easypaisa: {
      id: 'easypaisa',
      name: 'Easypaisa',
      region: 'Pakistan (PKR)',
      currencies: ['PKR'],
      configured: easyOk,
      mode: easyOk ? config.EASYPAISA_MODE : 'pending_configuration',
      supports_refunds: false,
      missing_vars: missing([
        ['EASYPAISA_STORE_ID', config.EASYPAISA_STORE_ID],
        ['EASYPAISA_HASH_KEY', config.EASYPAISA_HASH_KEY],
      ]),
    },
  };
}

function formatCompactUtc(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

async function createStripeCheckout(invoice, successUrl, cancelUrl) {
  if (!isRealSecret(config.STRIPE_SECRET_KEY)) {
    return { ok: false, configured: false, error: 'Stripe credentials are pending configuration.' };
  }
  const amountMinor = Math.round(Number(invoice.amount) * 100);
  const body = new URLSearchParams({
    mode: 'payment',
    success_url: successUrl,
    cancel_url: cancelUrl,
    customer_email: invoice.client_email,
    client_reference_id: String(invoice.id),
    'line_items[0][price_data][currency]': String(invoice.currency).toLowerCase(),
    'line_items[0][price_data][product_data][name]': `DEVNEXUS TECH Invoice ${invoice.invoice_number}`,
    'line_items[0][price_data][product_data][description]': String(invoice.description || '').slice(0, 250),
    'line_items[0][price_data][unit_amount]': String(amountMinor),
    'line_items[0][quantity]': '1',
    'metadata[invoice_id]': String(invoice.id),
    'metadata[invoice_number]': invoice.invoice_number,
  });

  const auth = Buffer.from(`${config.STRIPE_SECRET_KEY}:`).toString('base64');
  const res = await fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  }, 12000);
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    return { ok: true, configured: true, provider: 'stripe', session_id: data.id, checkout_url: data.url };
  }
  return { ok: false, configured: true, error: data.error?.message || `Stripe HTTP ${res.status}` };
}

function verifyStripeWebhookSignature(payloadBuffer, sigHeader) {
  if (!(isRealSecret(config.STRIPE_WEBHOOK_SECRET) && sigHeader && payloadBuffer)) return false;
  const parts = {};
  for (const item of String(sigHeader).split(',')) {
    const idx = item.indexOf('=');
    if (idx > 0) parts[item.slice(0, idx).trim()] = item.slice(idx + 1).trim();
  }
  if (!parts.t || !parts.v1) return false;
  const signedPayload = Buffer.concat([Buffer.from(`${parts.t}.`, 'utf8'), payloadBuffer]);
  const expected = crypto.createHmac('sha256', config.STRIPE_WEBHOOK_SECRET).update(signedPayload).digest('hex');
  return safeEqual(expected, parts.v1);
}

function paypalBaseUrl() {
  return config.PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

async function getPaypalToken() {
  const auth = Buffer.from(`${config.PAYPAL_CLIENT_ID}:${config.PAYPAL_CLIENT_SECRET}`).toString('base64');
  const res = await fetchWithTimeout(`${paypalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  }, 12000);
  if (!res.ok) return { token: null, error: `PayPal auth error HTTP ${res.status}` };
  const data = await res.json().catch(() => ({}));
  return { token: data.access_token || null, error: null };
}

async function createPaypalOrder(invoice, returnUrl, cancelUrl) {
  if (!(isRealSecret(config.PAYPAL_CLIENT_ID) && isRealSecret(config.PAYPAL_CLIENT_SECRET))) {
    return { ok: false, configured: false, error: 'PayPal credentials are pending configuration.' };
  }
  const { token, error } = await getPaypalToken();
  if (!token) return { ok: false, configured: true, error };

  const payload = {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: invoice.invoice_number,
      description: String(invoice.description || '').slice(0, 120),
      amount: { currency_code: String(invoice.currency).toUpperCase(), value: Number(invoice.amount).toFixed(2) },
    }],
    application_context: {
      brand_name: 'DEVNEXUS TECH',
      return_url: returnUrl,
      cancel_url: cancelUrl,
    },
  };
  const res = await fetchWithTimeout(`${paypalBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, 12000);
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    const approve = (data.links || []).find((l) => l.rel === 'approve')?.href || null;
    return { ok: true, configured: true, provider: 'paypal', session_id: data.id, checkout_url: approve };
  }
  return { ok: false, configured: true, error: data.message || `PayPal HTTP ${res.status}` };
}

function createPayoneerRequestLink(invoice) {
  if (!(isRealSecret(config.PAYONEER_PAYMENT_REQUEST_BASE_URL) && isRealSecret(config.PAYONEER_RECIPIENT_EMAIL))) {
    return { ok: false, configured: false, error: 'Payoneer request base URL is pending configuration.' };
  }
  const query = new URLSearchParams({
    reference: invoice.invoice_number,
    amount: Number(invoice.amount).toFixed(2),
    currency: String(invoice.currency).toUpperCase(),
    payer: invoice.client_email,
  }).toString();
  const sep = config.PAYONEER_PAYMENT_REQUEST_BASE_URL.includes('?') ? '&' : '?';
  return {
    ok: true,
    configured: true,
    provider: 'payoneer',
    session_id: invoice.invoice_number,
    checkout_url: `${config.PAYONEER_PAYMENT_REQUEST_BASE_URL}${sep}${query}`,
  };
}

function buildJazzcashCheckoutPayload(invoice, returnUrl) {
  if (!(isRealSecret(config.JAZZCASH_MERCHANT_ID) && isRealSecret(config.JAZZCASH_PASSWORD) && isRealSecret(config.JAZZCASH_INTEGRITY_SALT))) {
    return { ok: false, configured: false, error: 'JazzCash merchant credentials are pending configuration.' };
  }
  const now = new Date();
  const exp = new Date(now.getTime() + 3600 * 1000);
  const txnDt = formatCompactUtc(now);
  const expDt = formatCompactUtc(exp);
  const amountPaisa = String(Math.round(Number(invoice.amount) * 100));
  const fields = {
    pp_Version: '1.1',
    pp_TxnType: 'MWALLET',
    pp_Language: 'EN',
    pp_MerchantID: config.JAZZCASH_MERCHANT_ID,
    pp_Password: config.JAZZCASH_PASSWORD,
    pp_TxnRefNo: `DNX${txnDt}${invoice.id}`,
    pp_Amount: amountPaisa,
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: txnDt,
    pp_BillReference: invoice.invoice_number,
    pp_Description: String(invoice.description || '').slice(0, 100),
    pp_TxnExpiryDateTime: expDt,
    pp_ReturnURL: returnUrl,
  };
  const sortedKeys = Object.keys(fields).filter((k) => fields[k] !== '').sort();
  const hashInput = `${config.JAZZCASH_INTEGRITY_SALT}&${sortedKeys.map((k) => String(fields[k])).join('&')}`;
  fields.pp_SecureHash = crypto.createHmac('sha256', config.JAZZCASH_INTEGRITY_SALT).update(hashInput).digest('hex').toUpperCase();

  const endpoint = config.JAZZCASH_MODE === 'live'
    ? 'https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/'
    : 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/';
  return { ok: true, configured: true, provider: 'jazzcash', endpoint, form_fields: fields };
}

function buildEasypaisaCheckoutPayload(invoice, postBackUrl) {
  if (!(isRealSecret(config.EASYPAISA_STORE_ID) && isRealSecret(config.EASYPAISA_HASH_KEY))) {
    return { ok: false, configured: false, error: 'Easypaisa merchant credentials are pending configuration.' };
  }
  const exp = new Date(Date.now() + 3600 * 1000);
  const expCompact = formatCompactUtc(exp);
  const fields = {
    storeId: config.EASYPAISA_STORE_ID,
    amount: Number(invoice.amount).toFixed(1),
    postBackURL: postBackUrl,
    orderRefNum: invoice.invoice_number,
    expiryDate: `${expCompact.slice(0, 8)} ${expCompact.slice(8)}`,
    autoRedirect: '1',
    emailAddr: invoice.client_email,
  };
  const canonical = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('&');
  fields.merchantHashedReq = crypto.createHmac('sha256', config.EASYPAISA_HASH_KEY).update(canonical).digest('hex');

  const endpoint = config.EASYPAISA_MODE === 'live'
    ? 'https://easypay.easypaisa.com.pk/easypay/Index.jsf'
    : 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf';
  return { ok: true, configured: true, provider: 'easypaisa', endpoint, form_fields: fields };
}

async function refundPayment(provider, externalId, amount = null) {
  const cleanProvider = String(provider || '').toLowerCase();
  if (cleanProvider === 'stripe') {
    if (!isRealSecret(config.STRIPE_SECRET_KEY)) {
      return { ok: false, configured: false, error: 'Stripe credentials pending configuration.' };
    }
    const params = new URLSearchParams({ payment_intent: externalId });
    if (amount !== null && amount !== undefined) {
      params.set('amount', String(Math.round(Number(amount) * 100)));
    }
    const auth = Buffer.from(`${config.STRIPE_SECRET_KEY}:`).toString('base64');
    const res = await fetchWithTimeout('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    }, 12000);
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, refund_id: body.id, status: body.status };
    return { ok: false, error: body.error?.message || 'Stripe refund failed' };
  }

  if (cleanProvider === 'paypal') {
    if (!(isRealSecret(config.PAYPAL_CLIENT_ID) && isRealSecret(config.PAYPAL_CLIENT_SECRET))) {
      return { ok: false, configured: false, error: 'PayPal credentials pending configuration.' };
    }
    const { token, error } = await getPaypalToken();
    if (!token) return { ok: false, error };
    const res = await fetchWithTimeout(`${paypalBaseUrl()}/v2/payments/captures/${encodeURIComponent(externalId)}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }, 12000);
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, refund_id: body.id, status: body.status };
    return { ok: false, error: body.message || 'PayPal refund failed' };
  }

  return { ok: false, error: `Automated API refund is not supported for provider '${cleanProvider}'.` };
}

module.exports = {
  getPaymentProvidersStatus,
  createStripeCheckout,
  verifyStripeWebhookSignature,
  createPaypalOrder,
  createPayoneerRequestLink,
  buildJazzcashCheckoutPayload,
  buildEasypaisaCheckoutPayload,
  refundPayment,
};
