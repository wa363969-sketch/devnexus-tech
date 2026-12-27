'use strict';

/**
 * DEVNEXUS TECH — ClickUp Task & Lead Sync Service.
 */

const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

const CLICKUP_API_BASE = 'https://api.clickup.com/api/v2';

function isClickupConfigured() {
  return isRealSecret(config.CLICKUP_API_TOKEN) && isRealSecret(config.CLICKUP_LIST_ID);
}

function headers() {
  return {
    Authorization: config.CLICKUP_API_TOKEN,
    'Content-Type': 'application/json',
  };
}

async function testClickupConnection() {
  if (!isRealSecret(config.CLICKUP_API_TOKEN)) {
    return { ok: false, configured: false, detail: 'CLICKUP_API_TOKEN pending configuration.' };
  }
  try {
    const userRes = await fetchWithTimeout(`${CLICKUP_API_BASE}/user`, { headers: headers() }, 8000);
    const userText = await userRes.text();
    if (!userRes.ok) {
      return { ok: false, configured: true, detail: `ClickUp auth HTTP ${userRes.status}: ${userText.slice(0, 200)}` };
    }
    let userJson = {};
    try { userJson = JSON.parse(userText); } catch { /* ignore */ }
    const username = userJson.user?.username || 'authenticated';

    if (!isRealSecret(config.CLICKUP_LIST_ID)) {
      return { ok: false, configured: false, detail: `Authenticated as ${username}, but CLICKUP_LIST_ID is missing.` };
    }

    const listRes = await fetchWithTimeout(`${CLICKUP_API_BASE}/list/${encodeURIComponent(config.CLICKUP_LIST_ID)}`, { headers: headers() }, 8000);
    const listText = await listRes.text();
    if (listRes.ok) {
      let listJson = {};
      try { listJson = JSON.parse(listText); } catch { /* ignore */ }
      return { ok: true, configured: true, detail: `Connected as ${username}; target list '${listJson.name || config.CLICKUP_LIST_ID}' verified.` };
    }
    return { ok: false, configured: true, detail: `Authenticated as ${username}, list check HTTP ${listRes.status}` };
  } catch (err) {
    return { ok: false, configured: true, detail: err.message };
  }
}

async function createClickupInquiryTask(inquiry) {
  if (!isClickupConfigured()) {
    return { synced: false, configured: false, detail: 'ClickUp API token or List ID pending configuration.' };
  }

  const payload = {
    name: `[Lead #${inquiry.id}] ${inquiry.project_type} — ${inquiry.company_name || inquiry.full_name}`,
    description:
      `Client: ${inquiry.full_name} (${inquiry.email})\n` +
      `Phone: ${inquiry.phone || 'N/A'}\n` +
      `Company: ${inquiry.company_name || 'N/A'}\n` +
      `Country: ${inquiry.country}\n` +
      `Budget: ${inquiry.budget}\n` +
      `Timeline: ${inquiry.timeline || 'Flexible'}\n` +
      `Source: ${inquiry.source}\n\n` +
      `Brief:\n${String(inquiry.message || '').slice(0, 1800)}`,
    priority: 2,
    tags: ['devnexus-lead', String(inquiry.project_type || '').toLowerCase().replace(/\s+/g, '-')],
  };

  try {
    const res = await fetchWithTimeout(`${CLICKUP_API_BASE}/list/${encodeURIComponent(config.CLICKUP_LIST_ID)}/task`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(payload),
    }, 8000);
    const text = await res.text();
    if (res.ok) {
      let data = {};
      try { data = JSON.parse(text); } catch { /* ignore */ }
      return { synced: true, configured: true, task_id: data.id, url: data.url, detail: 'ClickUp task created.' };
    }
    return { synced: false, configured: true, detail: `ClickUp HTTP ${res.status}: ${text.slice(0, 200)}` };
  } catch (err) {
    return { synced: false, configured: true, detail: err.message };
  }
}

module.exports = { isClickupConfigured, testClickupConnection, createClickupInquiryTask };
