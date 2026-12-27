'use strict';

/**
 * DEVNEXUS TECH — Server-Side Appwrite Database Sync Service.
 */

const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

function isAppwriteServerConfigured() {
  return (
    isRealSecret(config.APPWRITE_ENDPOINT) &&
    isRealSecret(config.APPWRITE_PROJECT_ID) &&
    isRealSecret(config.APPWRITE_API_KEY) &&
    Boolean(config.APPWRITE_DATABASE_ID)
  );
}

function appwriteHeaders() {
  return {
    'X-Appwrite-Project': config.APPWRITE_PROJECT_ID,
    'X-Appwrite-Key': config.APPWRITE_API_KEY,
    'Content-Type': 'application/json',
  };
}

async function syncDocumentToAppwrite(collectionId, documentId, data, permissions = null) {
  if (!isAppwriteServerConfigured()) {
    return { synced: false, configured: false, detail: 'Appwrite server API key pending configuration.' };
  }

  const url = `${config.APPWRITE_ENDPOINT}/databases/${encodeURIComponent(config.APPWRITE_DATABASE_ID)}/collections/${encodeURIComponent(collectionId)}/documents`;
  const payload = { documentId: String(documentId), data };
  if (permissions) payload.permissions = permissions;

  try {
    let res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: appwriteHeaders(),
      body: JSON.stringify(payload),
    }, 8000);

    if (res.status === 409) {
      res = await fetchWithTimeout(`${url}/${encodeURIComponent(documentId)}`, {
        method: 'PATCH',
        headers: appwriteHeaders(),
        body: JSON.stringify({ data }),
      }, 8000);
    }

    const text = await res.text();
    if (res.ok) {
      let json = {};
      try { json = JSON.parse(text); } catch { /* ignore */ }
      return { synced: true, configured: true, document_id: json.$id || documentId };
    }
    return { synced: false, configured: true, detail: `Appwrite HTTP ${res.status}: ${text.slice(0, 200)}` };
  } catch (err) {
    return { synced: false, configured: true, detail: err.message };
  }
}

async function syncInquiryToAppwrite(inquiry) {
  const docData = {
    localId: inquiry.id,
    userId: inquiry.user_id || '',
    fullName: inquiry.full_name,
    email: inquiry.email,
    phone: inquiry.phone || '',
    companyName: inquiry.company_name || '',
    country: inquiry.country,
    projectType: inquiry.project_type,
    budget: inquiry.budget,
    timeline: inquiry.timeline || '',
    message: String(inquiry.message || '').slice(0, 2000),
    status: inquiry.status,
    createdAt: inquiry.created_at || '',
  };
  const perms = inquiry.user_id ? [`read("user:${inquiry.user_id}")`] : null;
  return syncDocumentToAppwrite(
    config.APPWRITE_COLLECTION_INQUIRIES,
    `inq_${inquiry.id}`,
    docData,
    perms
  );
}

async function testAppwriteConnection() {
  if (!isAppwriteServerConfigured()) {
    return { ok: false, configured: false, detail: 'APPWRITE_PROJECT_ID or APPWRITE_API_KEY missing.' };
  }
  try {
    const res = await fetchWithTimeout(
      `${config.APPWRITE_ENDPOINT}/databases/${encodeURIComponent(config.APPWRITE_DATABASE_ID)}`,
      { headers: appwriteHeaders() },
      8000
    );
    const text = await res.text();
    if (res.ok) {
      let json = {};
      try { json = JSON.parse(text); } catch { /* ignore */ }
      return { ok: true, configured: true, database: json.name || config.APPWRITE_DATABASE_ID };
    }
    return { ok: false, configured: true, detail: `Appwrite HTTP ${res.status}: ${text.slice(0, 200)}` };
  } catch (err) {
    return { ok: false, configured: true, detail: err.message };
  }
}

module.exports = {
  isAppwriteServerConfigured,
  syncDocumentToAppwrite,
  syncInquiryToAppwrite,
  testAppwriteConnection,
};
