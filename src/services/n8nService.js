'use strict';

/**
 * DEVNEXUS TECH — n8n Automation Webhook Dispatcher.
 */

const crypto = require('crypto');
const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

async function dispatchN8nEvent(eventName, payload) {
  if (!isRealSecret(config.N8N_WEBHOOK_URL)) {
    return {
      dispatched: false,
      configured: false,
      detail: 'n8n webhook URL pending configuration (N8N_WEBHOOK_URL).',
    };
  }

  const envelope = {
    event: eventName,
    source: 'devnexus-tech-node-api',
    timestamp: new Date().toISOString(),
    data: payload,
  };
  const raw = JSON.stringify(envelope);
  const headers = {
    'Content-Type': 'application/json',
    'X-Devnexus-Event': eventName,
  };

  if (isRealSecret(config.N8N_WEBHOOK_SECRET)) {
    const sig = crypto.createHmac('sha256', config.N8N_WEBHOOK_SECRET).update(raw).digest('hex');
    headers['X-Devnexus-Signature'] = `sha256=${sig}`;
  }

  try {
    const res = await fetchWithTimeout(config.N8N_WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: raw,
    }, 8000);
    if (res.ok) {
      return { dispatched: true, configured: true, status_code: res.status, detail: 'n8n workflow triggered' };
    }
    return { dispatched: false, configured: true, status_code: res.status, detail: `n8n returned HTTP ${res.status}` };
  } catch (err) {
    return { dispatched: false, configured: true, detail: err.message };
  }
}

module.exports = { dispatchN8nEvent };
