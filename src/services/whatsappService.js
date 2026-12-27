'use strict';

/**
 * DEVNEXUS TECH — WhatsApp Business Cloud API (Meta Graph API) Service.
 */

const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '');
}

function isWhatsappConfigured() {
  return isRealSecret(config.WHATSAPP_PHONE_NUMBER_ID) && isRealSecret(config.WHATSAPP_ACCESS_TOKEN);
}

async function sendWhatsappMessage({
  toNumber,
  textBody = null,
  templateName = null,
  templateLang = 'en_US',
  templateParams = null,
}) {
  if (!isWhatsappConfigured()) {
    return {
      sent: false,
      configured: false,
      detail: 'WhatsApp Business Cloud API pending configuration (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN).',
    };
  }

  const cleaned = normalizePhone(toNumber);
  if (cleaned.length < 8) {
    return { sent: false, configured: true, detail: 'Invalid recipient WhatsApp number.' };
  }

  const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(config.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
  let payload;
  if (templateName) {
    const template = {
      name: templateName,
      language: { code: templateLang },
    };
    if (Array.isArray(templateParams) && templateParams.length) {
      template.components = [{
        type: 'body',
        parameters: templateParams.map((p) => ({ type: 'text', text: String(p).slice(0, 200) })),
      }];
    }
    payload = { messaging_product: 'whatsapp', to: cleaned, type: 'template', template };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleaned,
      type: 'text',
      text: { preview_url: false, body: String(textBody || '').slice(0, 4096) },
    };
  }

  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }, 10000);

    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { /* ignore */ }
    if (res.ok) {
      const msgId = (data.messages && data.messages[0] && data.messages[0].id) || null;
      return { sent: true, configured: true, message_id: msgId, detail: 'Delivered via Meta WhatsApp Cloud API' };
    }
    return {
      sent: false,
      configured: true,
      detail: `WhatsApp Cloud API error HTTP ${res.status}: ${data.error?.message || text.slice(0, 200)}`,
    };
  } catch (err) {
    return { sent: false, configured: true, detail: err.message };
  }
}

async function notifyAdminWhatsapp(inquiry) {
  const adminNum = config.WHATSAPP_ADMIN_RECIPIENT || config.WHATSAPP_BUSINESS_NUMBER;
  if (!isWhatsappConfigured() || !adminNum) {
    return {
      sent: false,
      configured: isWhatsappConfigured(),
      detail: 'WhatsApp admin alert skipped (API or WHATSAPP_ADMIN_RECIPIENT pending configuration).',
    };
  }
  const summary =
    `DEVNEXUS TECH Inquiry #${inquiry.id}\n` +
    `Name: ${inquiry.full_name} (${inquiry.country})\n` +
    `Service: ${inquiry.project_type}\n` +
    `Budget: ${inquiry.budget}\n` +
    `Email: ${inquiry.email}`;
  return sendWhatsappMessage({ toNumber: adminNum, textBody: summary });
}

module.exports = { isWhatsappConfigured, sendWhatsappMessage, notifyAdminWhatsapp };
