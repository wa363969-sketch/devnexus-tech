'use strict';

/**
 * DEVNEXUS TECH — Central Supabase Database & Memory Service (with offline fallback store).
 */

const crypto = require('crypto');
const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

const FALLBACK_STORE = {
  conversations: new Map(),
  messages: [],
  leads: [],
  handovers: [],
  notifications: [],
  ai_settings: {
    system_configuration: {
      ai_enabled: true,
      is_global_ai_enabled: true,
      default_provider: 'openai',
      openai_model: 'gpt-4o-mini',
      temperature: 0.4,
      supported_languages: ['en', 'ur', 'roman_ur'],
      identity_name: 'DevNexus AI — Business & Engineering Consultant',
      standard_intro: "I am Shabeer's Business & Engineering AI Assistant from DEVNEXUS TECH. I help founders and enterprises explore our services, estimate budgets and timelines, review our portfolio architectures, and scope new software or AI projects.",
      welcome_message: "Welcome to DEVNEXUS TECH! I'm your Business & Engineering AI Assistant. Ask me about our services, project pricing & timelines, portfolio architectures, payment integrations, or tell me what you're looking to build.",
    },
  },
  projects: new Map([
    ['DNX-2026-081', {
      project_code: 'DNX-2026-081',
      client_name: 'Marcus Vance',
      client_email: 'client@vance-logistics.co.uk',
      client_phone: '+447911123456',
      title: 'Enterprise Logistics Management System',
      service_type: 'Custom Software Development',
      stage: 'Development',
      progress_pct: 65,
      deadline: '2026-12-20',
      public_status_summary: 'Milestone 3 (Live Fleet Telemetry Dashboard) is currently under active development. 65% of sprint objectives completed.',
      milestones: [
        { title: 'System Architecture & Schema Design', status: 'Completed', progress: 100 },
        { title: 'REST API Gateway & Authentication', status: 'Completed', progress: 100 },
        { title: 'Live Fleet Telemetry Dashboard', status: 'In Progress', progress: 65 },
      ],
    }],
  ]),
  knowledge_base: [
    {
      id: 'kb-1',
      category: 'company',
      title: 'DEVNEXUS TECH Overview & Founder',
      content:
        'DEVNEXUS TECH (https://devnexus-tech.vercel.app) is a newly launched software development and AI solutions studio ' +
        'founded by Principal Software Architect Shabeer Ahmed (wa363969@gmail.com, WhatsApp: +92 340 4942126). ' +
        'Headquartered in Pakistan (PKT UTC+5) with timezone overlap for UK (GMT), USA/Canada (EST/PST), UAE (GST), Europe, and Australia (AEST). ' +
        'Response SLA is under 24 hours on business days. Clients receive direct architect access, milestone accountability, ' +
        '100% IP & GitHub repository ownership, and zero fabricated claims.',
      tags: ['company', 'shabeer', 'founder', 'markets', 'sla', 'contact', 'whatsapp', 'email'],
    },
    {
      id: 'kb-2',
      category: 'services',
      title: 'DEVNEXUS TECH 9 Core Services & Starting Prices',
      content:
        '1. Website Development ($900+, 2-4 weeks): Responsive corporate & conversion websites with SEO, Open Graph, dark/light themes. ' +
        '2. Web Application Development ($2,400+, 4-8 weeks): Multi-tenant SaaS, client portals, React/Next.js, Appwrite/PostgreSQL. ' +
        '3. E-commerce Development ($1,800+, 3-6 weeks): Multi-currency storefronts with Stripe, PayPal, Payoneer, JazzCash & Easypaisa. ' +
        '4. Custom Software Development ($2,800+, 5-10 weeks): Internal ERPs, CRMs, operational systems with RBAC and audit trails. ' +
        '5. AI Chatbots ($1,200+, 2-4 weeks): Server-side OpenAI & Google Gemini assistants with company RAG and CRM handoff. ' +
        '6. AI Automation ($1,000+, 1-3 weeks): n8n workflows, HMAC webhooks, lead scoring, Resend email & WhatsApp Cloud triggers. ' +
        '7. Admin Dashboard Development ($1,900+, 3-6 weeks): Executive CRM, invoicing, analytics & CMS control planes. ' +
        '8. UI/UX Design ($800+, 1-3 weeks): Figma wireframes, design tokens, interactive prototypes. ' +
        '9. API Integration ($750+, 1-3 weeks): Appwrite, Google OAuth, Stripe, PayPal, JazzCash, Easypaisa, Resend, WhatsApp & n8n.',
      tags: ['services', 'pricing', 'cost', 'estimate', 'website', 'webapp', 'ecommerce', 'software', 'chatbot', 'automation', 'dashboard', 'ui', 'ux', 'api'],
    },
    {
      id: 'kb-3',
      category: 'pricing_policy',
      title: 'Pricing Policy, Milestones & Payment Gateways',
      content:
        "All prices shared by DevNexus AI are tentative estimation guidelines; formal binding quotations require Shabeer Ahmed's review and approval. " +
        'Projects follow milestone-based billing with live staging previews before each milestone release. ' +
        'Supported payment architectures: Stripe, PayPal, Payoneer, and direct wire for international clients (USD, GBP, EUR, CAD, AUD), ' +
        'plus JazzCash and Easypaisa for Pakistani clients (PKR).',
      tags: ['pricing', 'cost', 'quote', 'budget', 'payment', 'stripe', 'paypal', 'payoneer', 'jazzcash', 'easypaisa', 'milestone'],
    },
    {
      id: 'kb-4',
      category: 'procedures',
      title: '6-Stage Engineering & Delivery Process',
      content:
        '01. Discovery & Scope Alignment (Days 1-3): Goals, constraints, integration audit, milestone plan. ' +
        '02. System & Data Architecture (Days 4-7): PostgreSQL/Appwrite schemas, API blueprint, RBAC matrix. ' +
        '03. Figma UI/UX & Prototyping (Week 2): Responsive wireframes, design tokens, interactive flow review. ' +
        '04. Iterative Full-Stack Engineering (Weeks 3-5): Modular TypeScript/React/Next.js/Node.js/Python/n8n builds with GitHub PRs & staging URLs. ' +
        '05. Security, QA & Performance Audit (Week 6): Cross-device QA, auth & webhook security pass, Lighthouse tuning. ' +
        '06. Deployment, Handover & Support (Launch): Cloud deployment, SSL, docs, 100% IP & GitHub transfer, and 30-day warranty.',
      tags: ['process', 'delivery', 'timeline', 'quality', 'ip', 'ownership', 'warranty', 'github'],
    },
    {
      id: 'kb-5',
      category: 'portfolio',
      title: 'Concept Portfolio Projects & GitHub Repositories',
      content:
        'All showcase projects are functional Concept Architectures (zero fabricated client claims) available on GitHub (https://github.com/wa363969-sketch): ' +
        '1. Enterprise Logistics Management Portal (enterprise-logistics-portal) — Node.js/Python, PostgreSQL, React, TypeScript freight dispatch & telemetry. ' +
        '2. OmniFlow SaaS Analytics & Billing (omniflow-saas-analytics) — Next.js, React, Node.js, PostgreSQL, Stripe MRR/ARR & webhooks. ' +
        '3. NexusAI Support & n8n Lead Engine (nexusai-lead-engine) — OpenAI/Gemini, n8n, Appwrite, React WhatsApp CRM pipeline. ' +
        '4. Apex Health Telemedicine Suite (apex-health-telemedicine) — React, PostgreSQL, WebRTC encrypted consultations & RBAC. ' +
        '5. ShopCore Multi-Currency Storefront (shopcore-ecommerce) — React, TypeScript, Node.js, PostgreSQL with Stripe, PayPal, JazzCash & Easypaisa.',
      tags: ['portfolio', 'projects', 'work', 'github', 'demo', 'omniflow', 'nexusai', 'apex', 'shopcore'],
    },
    {
      id: 'kb-6',
      category: 'technologies',
      title: 'Technology Stack & Security Standards',
      content:
        'Core Stack: HTML/CSS/JS, React & Next.js, TypeScript, Tailwind CSS, Node.js (Express), Python (Flask/FastAPI), PostgreSQL, Appwrite (Auth, Google OAuth 2.0, Database, Storage), n8n, Figma, Git/GitHub, Hostinger & Vercel. ' +
        'Security Standards: LLM keys, payment secrets, and Appwrite admin keys stay strictly server-side; RBAC enforcement; HMAC-SHA256 webhook verification; sanitized inputs; and zero client-side secret exposure.',
      tags: ['tech', 'stack', 'react', 'nextjs', 'python', 'nodejs', 'postgresql', 'appwrite', 'n8n', 'figma', 'security', 'oauth'],
    },
    {
      id: 'kb-7',
      category: 'onboarding',
      title: 'How to Start a Project with DEVNEXUS TECH',
      content:
        'Prospective clients can start immediately by submitting project scope & budget via /start-project (interactive estimator), ' +
        'sending an inquiry via /contact, or messaging Shabeer Ahmed directly on WhatsApp (+92 340 4942126) or emailing wa363969@gmail.com.',
      tags: ['start', 'hire', 'book', 'consultation', 'inquiry', 'form', 'estimator'],
    },
  ],
};

function isSupabaseConfigured() {
  return isRealSecret(config.SUPABASE_URL) && isRealSecret(config.SUPABASE_SERVICE_ROLE_KEY);
}

function supabaseHeaders() {
  return {
    apikey: config.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${config.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

function uuid() {
  return crypto.randomUUID();
}

async function getOrCreateConversation(channel, externalId, userName = 'Visitor') {
  const cleanChannel = channel === 'whatsapp' ? 'whatsapp' : 'website';
  const cleanExtId = String(externalId || `${cleanChannel}-anon-${uuid().slice(0, 8)}`).trim();

  if (isSupabaseConfigured()) {
    try {
      const q = `${config.SUPABASE_URL}/rest/v1/conversations?channel=eq.${encodeURIComponent(cleanChannel)}&external_id=eq.${encodeURIComponent(cleanExtId)}&limit=1`;
      const res = await fetchWithTimeout(q, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) return rows[0];
      }
      const ins = await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/conversations`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({
          channel: cleanChannel,
          external_id: cleanExtId,
          session_id: cleanExtId,
          status: 'active',
          is_ai_enabled: true,
          current_mode: 'general',
          metadata: { user_name: userName },
        }),
      }, 5000);
      if (ins.ok) {
        const created = await ins.json();
        if (Array.isArray(created) && created.length) return created[0];
      }
    } catch { /* fallback */ }
  }

  const key = `${cleanChannel}:${cleanExtId}`;
  if (!FALLBACK_STORE.conversations.has(key)) {
    const now = new Date().toISOString();
    FALLBACK_STORE.conversations.set(key, {
      id: uuid(),
      channel: cleanChannel,
      external_id: cleanExtId,
      session_id: cleanExtId,
      status: 'active',
      is_ai_enabled: true,
      current_mode: 'general',
      metadata: { user_name: userName },
      created_at: now,
      updated_at: now,
    });
  }
  return FALLBACK_STORE.conversations.get(key);
}

async function saveMessage({ conversationId, senderType, channel, content, modeUsed = null, tokensUsed = 0 }) {
  const record = {
    id: uuid(),
    conversation_id: conversationId,
    sender_type: senderType,
    channel,
    content,
    mode_used: modeUsed,
    tokens_used: tokensUsed,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    try {
      await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/messages`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify(record),
      }, 5000);
    } catch { /* fallback */ }
  }

  FALLBACK_STORE.messages.push(record);
  return record;
}

async function getConversationHistory(conversationId, limit = 8) {
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/messages?conversation_id=eq.${encodeURIComponent(conversationId)}&order=created_at.asc&limit=${limit}`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }

  return FALLBACK_STORE.messages
    .filter((m) => m.conversation_id === conversationId)
    .slice(-limit);
}

async function setConversationAiStatus(conversationId, isEnabled, status = 'active') {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/conversations?id=eq.${encodeURIComponent(conversationId)}`;
      const res = await fetchWithTimeout(url, {
        method: 'PATCH',
        headers: supabaseHeaders(),
        body: JSON.stringify({ is_ai_enabled: isEnabled, status, updated_at: now }),
      }, 5000);
      if (res.ok) return true;
    } catch { /* fallback */ }
  }

  for (const convo of FALLBACK_STORE.conversations.values()) {
    if (convo.id === conversationId) {
      convo.is_ai_enabled = isEnabled;
      convo.status = status;
      convo.updated_at = now;
      return true;
    }
  }
  return true;
}

async function searchKnowledgeBase(queryText, queryEmbedding = null, limit = 3) {
  if (isSupabaseConfigured() && queryEmbedding) {
    try {
      const res = await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/rpc/match_knowledge_base`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({
          query_embedding: queryEmbedding,
          match_threshold: 0.55,
          match_count: limit,
        }),
      }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }

  const qWords = String(queryText || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  return FALLBACK_STORE.knowledge_base
    .map((item) => {
      let score = 0;
      const contentLower = item.content.toLowerCase();
      const titleLower = item.title.toLowerCase();
      const tagsLower = (item.tags || []).map((t) => t.toLowerCase());
      for (const w of qWords) {
        if (titleLower.includes(w)) score += 3;
        if (contentLower.includes(w)) score += 1;
        if (tagsLower.includes(w)) score += 2;
      }
      return { score, item };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item);
}

async function createLead(leadData) {
  let score = leadData.score;
  if (score === undefined || score === null) {
    score = 40;
    if (leadData.email && String(leadData.email).includes('@')) score += 20;
    if (leadData.phone && String(leadData.phone).length >= 8) score += 15;
    if (leadData.budget) score += 15;
    if (leadData.timeline) score += 10;
    score = Math.min(100, score);
  }

  let priority = 'medium';
  if (score >= 80) priority = 'urgent';
  else if (score >= 65) priority = 'high';
  else if (score < 50) priority = 'low';

  const now = new Date().toISOString();
  const record = {
    id: uuid(),
    conversation_id: leadData.conversation_id || null,
    full_name: leadData.full_name || 'Prospective Client',
    email: leadData.email || null,
    phone: leadData.phone || null,
    company_name: leadData.company_name || null,
    country: leadData.country || 'International',
    service_requested: leadData.service_requested || 'Custom Software Development',
    project_description: leadData.project_description || '',
    budget: leadData.budget || 'TBD',
    timeline: leadData.timeline || 'Flexible',
    score,
    priority,
    status: 'new',
    notes: leadData.notes || '',
    created_at: now,
    updated_at: now,
  };

  if (isSupabaseConfigured()) {
    try {
      const res = await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/leads`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify(record),
      }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) return rows[0];
      }
    } catch { /* fallback */ }
  }

  FALLBACK_STORE.leads.unshift(record);
  return record;
}

async function getLeads({ limit = 50, status = null } = {}) {
  if (isSupabaseConfigured()) {
    try {
      let url = `${config.SUPABASE_URL}/rest/v1/leads?order=created_at.desc&limit=${limit}`;
      if (status && status !== 'All') url += `&status=eq.${encodeURIComponent(status)}`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }

  let rows = FALLBACK_STORE.leads;
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  return rows.slice(0, limit);
}

async function updateLead(leadId, updates) {
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/leads?id=eq.${encodeURIComponent(leadId)}`;
      const res = await fetchWithTimeout(url, {
        method: 'PATCH',
        headers: supabaseHeaders(),
        body: JSON.stringify(updates),
      }, 5000);
      if (res.ok) return true;
    } catch { /* fallback */ }
  }

  const found = FALLBACK_STORE.leads.find((l) => String(l.id) === String(leadId));
  if (!found) return false;
  Object.assign(found, updates, { updated_at: new Date().toISOString() });
  return true;
}

async function requestHandover(conversationId, channel, reason, requestedBy = 'customer') {
  await setConversationAiStatus(conversationId, false, 'handed_over');
  const record = {
    id: uuid(),
    conversation_id: conversationId,
    channel,
    reason,
    status: 'pending',
    requested_by: requestedBy,
    assigned_to: 'Shabeer Ahmed',
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    try {
      const res = await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/handover_requests`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify(record),
      }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) return rows[0];
      }
    } catch { /* fallback */ }
  }

  FALLBACK_STORE.handovers.unshift(record);
  return record;
}

async function getHandovers(status = null) {
  if (isSupabaseConfigured()) {
    try {
      let url = `${config.SUPABASE_URL}/rest/v1/handover_requests?order=created_at.desc`;
      if (status && status !== 'All') url += `&status=eq.${encodeURIComponent(status)}`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }

  if (status && status !== 'All') {
    return FALLBACK_STORE.handovers.filter((h) => h.status === status);
  }
  return FALLBACK_STORE.handovers;
}

async function resolveHandover(handoverId, conversationId = null) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/handover_requests?id=eq.${encodeURIComponent(handoverId)}`;
      await fetchWithTimeout(url, {
        method: 'PATCH',
        headers: supabaseHeaders(),
        body: JSON.stringify({ status: 'resolved', resolved_at: now }),
      }, 5000);
    } catch { /* fallback */ }
  }

  const found = FALLBACK_STORE.handovers.find((h) => String(h.id) === String(handoverId));
  if (found) {
    found.status = 'resolved';
    found.resolved_at = now;
    const cid = conversationId || found.conversation_id;
    if (cid) await setConversationAiStatus(cid, true, 'active');
  } else if (conversationId) {
    await setConversationAiStatus(conversationId, true, 'active');
  }
  return true;
}

/**
 * Strict tenant verification: refuses to return private project details
 * unless matching clientEmail or clientPhone is verified.
 */
async function getVerifiedProjectStatus(projectCode, clientEmail = null, clientPhone = null) {
  const code = String(projectCode || '').trim().toUpperCase();
  if (!clientEmail && !clientPhone) return null;

  let proj = FALLBACK_STORE.projects.get(code) || null;
  if (!proj && isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/projects?project_code=eq.${encodeURIComponent(code)}&limit=1`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) proj = rows[0];
      }
    } catch { /* ignore */ }
  }
  if (!proj) return null;

  const emailMatches = clientEmail && String(clientEmail).trim().toLowerCase() === String(proj.client_email || '').trim().toLowerCase();
  const cleanPhone = (p) => String(p || '').replace(/[^\d]/g, '');
  const phoneMatches = clientPhone && cleanPhone(clientPhone).length >= 8 && cleanPhone(proj.client_phone).includes(cleanPhone(clientPhone));

  if (!emailMatches && !phoneMatches) return null;

  return {
    project_code: proj.project_code,
    title: proj.title,
    service_type: proj.service_type,
    stage: proj.stage,
    progress_pct: proj.progress_pct,
    deadline: proj.deadline || null,
    public_status_summary: proj.public_status_summary || null,
    milestones: proj.milestones || [],
  };
}

async function getAiSettings() {
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/ai_settings?key=eq.system_configuration&limit=1`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) return rows[0].value || {};
      }
    } catch { /* fallback */ }
  }
  return FALLBACK_STORE.ai_settings.system_configuration;
}

async function updateAiSetting(updates) {
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/ai_settings?key=eq.system_configuration`;
      const res = await fetchWithTimeout(url, {
        method: 'PATCH',
        headers: supabaseHeaders(),
        body: JSON.stringify({ value: updates, updated_at: new Date().toISOString() }),
      }, 5000);
      if (res.ok) return true;
    } catch { /* fallback */ }
  }
  Object.assign(FALLBACK_STORE.ai_settings.system_configuration, updates);
  return true;
}

async function getAllConversations(channel = null, limit = 50) {
  if (isSupabaseConfigured()) {
    try {
      let url = `${config.SUPABASE_URL}/rest/v1/conversations?order=last_message_at.desc&limit=${limit}`;
      if (channel && channel !== 'All') url += `&channel=eq.${encodeURIComponent(channel)}`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }

  let rows = Array.from(FALLBACK_STORE.conversations.values());
  if (channel && channel !== 'All') rows = rows.filter((r) => r.channel === channel);
  return rows.slice(0, limit);
}

async function getNotifications(limit = 50) {
  if (isSupabaseConfigured()) {
    try {
      const url = `${config.SUPABASE_URL}/rest/v1/notifications?order=created_at.desc&limit=${limit}`;
      const res = await fetchWithTimeout(url, { headers: supabaseHeaders() }, 5000);
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) return rows;
      }
    } catch { /* fallback */ }
  }
  return FALLBACK_STORE.notifications.slice(0, limit);
}

async function logNotification({ typeStr, recipient, title, body, channel = 'whatsapp' }) {
  const record = {
    id: uuid(),
    type: typeStr,
    recipient,
    channel,
    title,
    body,
    status: 'sent',
    sent_at: new Date().toISOString(),
  };
  if (isSupabaseConfigured()) {
    try {
      await fetchWithTimeout(`${config.SUPABASE_URL}/rest/v1/notifications`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify(record),
      }, 5000);
    } catch { /* fallback */ }
  }
  FALLBACK_STORE.notifications.unshift(record);
  return record;
}

module.exports = {
  FALLBACK_STORE,
  isSupabaseConfigured,
  getOrCreateConversation,
  saveMessage,
  getConversationHistory,
  setConversationAiStatus,
  searchKnowledgeBase,
  createLead,
  getLeads,
  updateLead,
  requestHandover,
  getHandovers,
  resolveHandover,
  getVerifiedProjectStatus,
  getAiSettings,
  updateAiSetting,
  getAllConversations,
  getNotifications,
  logNotification,
};
