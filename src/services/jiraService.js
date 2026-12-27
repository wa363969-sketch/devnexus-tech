'use strict';

/**
 * DEVNEXUS TECH — Jira Cloud REST API v3 Integration.
 */

const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

function isJiraConfigured() {
  return (
    isRealSecret(config.JIRA_BASE_URL) &&
    isRealSecret(config.JIRA_EMAIL) &&
    isRealSecret(config.JIRA_API_TOKEN) &&
    isRealSecret(config.JIRA_PROJECT_KEY)
  );
}

function headers() {
  const token = Buffer.from(`${config.JIRA_EMAIL}:${config.JIRA_API_TOKEN}`).toString('base64');
  return {
    Authorization: `Basic ${token}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

async function testJiraConnection() {
  if (!isJiraConfigured()) {
    return {
      ok: false,
      configured: false,
      detail: 'Jira credentials (JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY) pending configuration.',
    };
  }

  const base = config.JIRA_BASE_URL.replace(/\/+$/, '');
  try {
    const meRes = await fetchWithTimeout(`${base}/rest/api/3/myself`, { headers: headers() }, 8000);
    const meText = await meRes.text();
    if (!meRes.ok) {
      return { ok: false, configured: true, detail: `Jira auth HTTP ${meRes.status}: ${meText.slice(0, 200)}` };
    }
    let meJson = {};
    try { meJson = JSON.parse(meText); } catch { /* ignore */ }
    const displayName = meJson.displayName || config.JIRA_EMAIL;

    const projRes = await fetchWithTimeout(`${base}/rest/api/3/project/${encodeURIComponent(config.JIRA_PROJECT_KEY)}`, { headers: headers() }, 8000);
    const projText = await projRes.text();
    if (projRes.ok) {
      let projJson = {};
      try { projJson = JSON.parse(projText); } catch { /* ignore */ }
      return { ok: true, configured: true, detail: `Connected as ${displayName}; project '${projJson.name || config.JIRA_PROJECT_KEY}' (${config.JIRA_PROJECT_KEY}) verified.` };
    }
    return { ok: false, configured: true, detail: `Authenticated as ${displayName}, project check HTTP ${projRes.status}` };
  } catch (err) {
    return { ok: false, configured: true, detail: err.message };
  }
}

async function createJiraInquiryIssue(inquiry) {
  if (!isJiraConfigured()) {
    return { synced: false, configured: false, detail: 'Jira Cloud integration pending configuration.' };
  }

  const base = config.JIRA_BASE_URL.replace(/\/+$/, '');
  const bodyText =
    `Client: ${inquiry.full_name} (${inquiry.email})\n` +
    `Phone: ${inquiry.phone || 'N/A'}\n` +
    `Company: ${inquiry.company_name || 'N/A'}\n` +
    `Country: ${inquiry.country}\n` +
    `Service: ${inquiry.project_type}\n` +
    `Budget: ${inquiry.budget}\n` +
    `Timeline: ${inquiry.timeline || 'Flexible'}\n\n` +
    `Requirements:\n${String(inquiry.message || '').slice(0, 1800)}`;

  const payload = {
    fields: {
      project: { key: config.JIRA_PROJECT_KEY },
      summary: `[Inquiry #${inquiry.id}] ${inquiry.project_type} — ${inquiry.company_name || inquiry.full_name}`,
      issuetype: { name: config.JIRA_ISSUE_TYPE || 'Task' },
      description: {
        type: 'doc',
        version: 1,
        content: [{ type: 'paragraph', content: [{ type: 'text', text: bodyText }] }],
      },
      labels: ['devnexus-lead', 'client-inquiry'],
    },
  };

  try {
    const res = await fetchWithTimeout(`${base}/rest/api/3/issue`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(payload),
    }, 8000);
    const text = await res.text();
    if (res.ok) {
      let data = {};
      try { data = JSON.parse(text); } catch { /* ignore */ }
      const key = data.key || null;
      return { synced: true, configured: true, issue_key: key, url: key ? `${base}/browse/${key}` : null, detail: `Jira issue ${key} created.` };
    }
    return { synced: false, configured: true, detail: `Jira HTTP ${res.status}: ${text.slice(0, 200)}` };
  } catch (err) {
    return { synced: false, configured: true, detail: err.message };
  }
}

module.exports = { isJiraConfigured, testJiraConnection, createJiraInquiryIssue };
