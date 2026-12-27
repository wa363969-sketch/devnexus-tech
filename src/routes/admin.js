'use strict';

/**
 * DEVNEXUS TECH — Protected Admin Dashboard, CRM & AI Control Routes.
 */

const crypto = require('crypto');
const express = require('express');
const { getIntegrationStatus } = require('../config');
const {
  all,
  get,
  run,
  insertReturningId,
  nowIso,
  boolParam,
  serializeInquiry,
  serializeClient,
  serializeProject,
  serializeTask,
  serializePortfolio,
  serializeService,
  serializeTestimonial,
  serializeQuotation,
  serializeInvoice,
  serializeTransaction,
  serializeCommLog,
  serializeSetting,
  serializeAuditLog,
} = require('../db');
const { requireAdmin, sanitizeText, logAudit } = require('../security');
const { sendEmail, escapeHtml } = require('../services/emailService');
const { sendWhatsappMessage } = require('../services/whatsappService');
const { dispatchN8nEvent } = require('../services/n8nService');
const { testAppwriteConnection } = require('../services/appwriteService');
const { testClickupConnection } = require('../services/clickupService');
const { testJiraConnection } = require('../services/jiraService');
const {
  FALLBACK_STORE,
  getAiSettings,
  updateAiSetting,
  getAllConversations,
  getConversationHistory,
  setConversationAiStatus,
  saveMessage,
  getLeads,
  updateLead,
  getHandovers,
  resolveHandover,
  getNotifications,
} = require('../services/supabaseService');

const router = express.Router();
router.use(requireAdmin);

function shortHex(len = 4) {
  return crypto.randomBytes(Math.ceil(len / 2)).toString('hex').slice(0, len).toUpperCase();
}

function compactYm(date = new Date()) {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function compactYmd(date = new Date()) {
  return `${compactYm(date)}${String(date.getUTCDate()).padStart(2, '0')}`;
}

// Overview Analytics
router.get('/analytics', async (_req, res) => {
  const [inquiries, projects, invoices, clients, portCount, svcCount] = await Promise.all([
    all('SELECT * FROM inquiries'),
    all('SELECT * FROM projects'),
    all('SELECT * FROM invoices'),
    all('SELECT * FROM clients'),
    get('SELECT COUNT(*) AS cnt FROM portfolio_projects'),
    get('SELECT COUNT(*) AS cnt FROM services_catalog WHERE is_active = ?', [boolParam(true)]),
  ]);

  const statusCounts = {};
  const serviceCounts = {};
  for (const inq of inquiries) {
    statusCounts[inq.status] = (statusCounts[inq.status] || 0) + 1;
    serviceCounts[inq.project_type] = (serviceCounts[inq.project_type] || 0) + 1;
  }

  let paidTotal = 0;
  let pendingTotal = 0;
  for (const inv of invoices) {
    if (String(inv.status).toLowerCase() === 'paid') paidTotal += Number(inv.amount || 0);
    else pendingTotal += Number(inv.amount || 0);
  }

  const integrationsSummary = {};
  for (const [k, v] of Object.entries(getIntegrationStatus())) {
    integrationsSummary[k] = { configured: v.configured, mode: v.mode };
  }

  return res.json({
    success: true,
    overview: {
      total_inquiries: inquiries.length,
      total_clients: clients.length,
      total_projects: projects.length,
      portfolio_items: Number(portCount?.cnt || 0),
      active_services: Number(svcCount?.cnt || 0),
      paid_revenue_usd: Math.round(paidTotal * 100) / 100,
      pending_invoices_usd: Math.round(pendingTotal * 100) / 100,
      inquiries_by_status: statusCounts,
      inquiries_by_service: serviceCounts,
    },
    integrations_summary: integrationsSummary,
  });
});

// Inquiries & Lead CRM
router.get('/inquiries', async (req, res) => {
  const statusFilter = req.query.status;
  const rows = (statusFilter && statusFilter !== 'All')
    ? await all('SELECT * FROM inquiries WHERE status = ? ORDER BY created_at DESC', [statusFilter])
    : await all('SELECT * FROM inquiries ORDER BY created_at DESC');
  return res.json({ success: true, total: rows.length, inquiries: rows.map((r) => serializeInquiry(r, true)) });
});

router.patch('/inquiries/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await get('SELECT * FROM inquiries WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Inquiry not found.' });

  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const status = 'status' in data ? sanitizeText(data.status, 40) : existing.status;
  const notes = 'internal_notes' in data ? sanitizeText(data.internal_notes, 4000) : existing.internal_notes;
  const score = ('lead_score' in data && data.lead_score !== null && data.lead_score !== undefined)
    ? parseInt(data.lead_score, 10)
    : existing.lead_score;

  await run(
    'UPDATE inquiries SET status = ?, internal_notes = ?, lead_score = ?, updated_at = ? WHERE id = ?',
    [status, notes, score, nowIso(), id]
  );
  const updated = serializeInquiry(await get('SELECT * FROM inquiries WHERE id = ?', [id]), true);
  await dispatchN8nEvent('lead.updated', updated);
  await logAudit(req, 'inquiry_updated', `inquiry:${id}`, { status });
  return res.json({ success: true, inquiry: updated });
});

router.delete('/inquiries/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await get('SELECT id FROM inquiries WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Inquiry not found.' });
  await run('DELETE FROM inquiries WHERE id = ?', [id]);
  await logAudit(req, 'inquiry_deleted', `inquiry:${id}`);
  return res.json({ success: true });
});

router.post('/inquiries/:id/convert-project', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const inq = await get('SELECT * FROM inquiries WHERE id = ?', [id]);
  if (!inq) return res.status(404).json({ success: false, error: 'Inquiry not found.' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  let client = await get('SELECT * FROM clients WHERE email = ?', [inq.email]);
  let clientId;
  if (!client) {
    clientId = await insertReturningId(
      `INSERT INTO clients (appwrite_user_id, full_name, email, phone, company_name, country, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [inq.user_id, inq.full_name, inq.email, inq.phone, inq.company_name, inq.country, 'Active', nowIso()]
    );
  } else {
    clientId = client.id;
  }

  const ts = nowIso();
  const title = sanitizeText(body.title || `${inq.project_type} — ${inq.company_name || inq.full_name}`, 180);
  const projId = await insertReturningId(
    `INSERT INTO projects (client_id, appwrite_user_id, client_email, title, service_type, stage, progress_pct, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [clientId, inq.user_id, inq.email, title, inq.project_type, 'Discovery', 15, inq.message, ts, ts]
  );
  await run('UPDATE inquiries SET status = ?, updated_at = ? WHERE id = ?', ['Converted', ts, id]);
  const proj = serializeProject(await get('SELECT * FROM projects WHERE id = ?', [projId]), true);
  await dispatchN8nEvent('project.created', proj);
  await logAudit(req, 'inquiry_converted', `project:${projId}`, { inquiry_id: id });
  return res.status(201).json({ success: true, project: proj });
});

// Clients, Projects & Tasks
router.get('/clients', async (_req, res) => {
  const rows = await all('SELECT * FROM clients ORDER BY created_at DESC');
  return res.json({ success: true, clients: rows.map(serializeClient) });
});

router.post('/clients', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const email = sanitizeText(data.email, 150).toLowerCase();
  const fullName = sanitizeText(data.full_name, 120);
  if (!(email && fullName)) return res.status(400).json({ success: false, error: 'full_name and email are required.' });
  if (await get('SELECT id FROM clients WHERE email = ?', [email])) {
    return res.status(409).json({ success: false, error: 'Client email already exists.' });
  }
  const clientId = await insertReturningId(
    `INSERT INTO clients (full_name, email, phone, company_name, country, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fullName, email,
      sanitizeText(data.phone, 40) || null,
      sanitizeText(data.company_name, 140) || null,
      sanitizeText(data.country, 80) || null,
      sanitizeText(data.notes, 2000) || null,
      'Active', nowIso(),
    ]
  );
  const created = serializeClient(await get('SELECT * FROM clients WHERE id = ?', [clientId]));
  await logAudit(req, 'client_created', `client:${clientId}`, { email });
  return res.status(201).json({ success: true, client: created });
});

router.get('/projects', async (_req, res) => {
  const [rows, tasks] = await Promise.all([
    all('SELECT * FROM projects ORDER BY updated_at DESC'),
    all('SELECT * FROM project_tasks ORDER BY id DESC'),
  ]);
  return res.json({
    success: true,
    projects: rows.map((p) => serializeProject(p, true)),
    tasks: tasks.map(serializeTask),
  });
});

router.post('/projects', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const title = sanitizeText(data.title, 180);
  const clientEmail = sanitizeText(data.client_email, 150).toLowerCase();
  const serviceType = sanitizeText(data.service_type || 'Custom Software Development', 120);
  if (!(title && clientEmail)) return res.status(400).json({ success: false, error: 'title and client_email are required.' });

  const client = await get('SELECT * FROM clients WHERE email = ?', [clientEmail]);
  const ts = nowIso();
  const projId = await insertReturningId(
    `INSERT INTO projects (client_id, appwrite_user_id, client_email, title, service_type, stage, progress_pct, budget_usd, deadline, description, internal_notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      client ? client.id : null,
      client ? client.appwrite_user_id : null,
      clientEmail, title, serviceType,
      sanitizeText(data.stage || 'Discovery', 60),
      parseInt(data.progress_pct, 10) || 10,
      data.budget_usd ? Number(data.budget_usd) : null,
      sanitizeText(data.deadline, 40) || null,
      sanitizeText(data.description, 4000) || null,
      sanitizeText(data.internal_notes, 4000) || null,
      ts, ts,
    ]
  );
  const proj = serializeProject(await get('SELECT * FROM projects WHERE id = ?', [projId]), true);
  await dispatchN8nEvent('project.created', proj);
  await logAudit(req, 'project_created', `project:${projId}`, { title });
  return res.status(201).json({ success: true, project: proj });
});

router.patch('/projects/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const proj = await get('SELECT * FROM projects WHERE id = ?', [id]);
  if (!proj) return res.status(404).json({ success: false, error: 'Project not found.' });
  const data = req.body && typeof req.body === 'object' ? req.body : {};

  await run(
    `UPDATE projects SET title=?, stage=?, deadline=?, description=?, internal_notes=?, service_type=?, progress_pct=?, budget_usd=?, updated_at=? WHERE id=?`,
    [
      'title' in data ? sanitizeText(data.title, 180) : proj.title,
      'stage' in data ? sanitizeText(data.stage, 60) : proj.stage,
      'deadline' in data ? sanitizeText(data.deadline, 40) : proj.deadline,
      'description' in data ? sanitizeText(data.description, 4000) : proj.description,
      'internal_notes' in data ? sanitizeText(data.internal_notes, 4000) : proj.internal_notes,
      'service_type' in data ? sanitizeText(data.service_type, 120) : proj.service_type,
      'progress_pct' in data ? Math.max(0, Math.min(100, parseInt(data.progress_pct, 10) || 0)) : proj.progress_pct,
      ('budget_usd' in data && data.budget_usd !== null) ? Number(data.budget_usd) : proj.budget_usd,
      nowIso(), id,
    ]
  );
  const updated = serializeProject(await get('SELECT * FROM projects WHERE id = ?', [id]), true);
  await dispatchN8nEvent('project.updated', updated);
  await logAudit(req, 'project_updated', `project:${id}`, { stage: updated.stage, progress: updated.progress_pct });
  return res.json({ success: true, project: updated });
});

router.delete('/projects/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!(await get('SELECT id FROM projects WHERE id = ?', [id]))) {
    return res.status(404).json({ success: false, error: 'Project not found.' });
  }
  await run('DELETE FROM project_tasks WHERE project_id = ?', [id]);
  await run('DELETE FROM projects WHERE id = ?', [id]);
  await logAudit(req, 'project_deleted', `project:${id}`);
  return res.json({ success: true });
});

router.post('/tasks', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const projectId = parseInt(data.project_id, 10);
  const title = sanitizeText(data.title, 200);
  if (!(projectId && title)) return res.status(400).json({ success: false, error: 'project_id and title are required.' });
  const taskId = await insertReturningId(
    `INSERT INTO project_tasks (project_id, title, status, priority, due_date, assignee, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      projectId, title,
      sanitizeText(data.status || 'Todo', 40),
      sanitizeText(data.priority || 'Medium', 30),
      sanitizeText(data.due_date, 40) || null,
      sanitizeText(data.assignee, 100) || null,
      nowIso(),
    ]
  );
  return res.status(201).json({ success: true, task: serializeTask(await get('SELECT * FROM project_tasks WHERE id = ?', [taskId])) });
});

router.patch('/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const task = await get('SELECT * FROM project_tasks WHERE id = ?', [id]);
  if (!task) return res.status(404).json({ success: false, error: 'Task not found.' });
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  await run(
    'UPDATE project_tasks SET title=?, status=?, priority=?, due_date=?, assignee=? WHERE id=?',
    [
      'title' in data ? sanitizeText(data.title, 200) : task.title,
      'status' in data ? sanitizeText(data.status, 40) : task.status,
      'priority' in data ? sanitizeText(data.priority, 30) : task.priority,
      'due_date' in data ? sanitizeText(data.due_date, 40) : task.due_date,
      'assignee' in data ? sanitizeText(data.assignee, 100) : task.assignee,
      id,
    ]
  );
  return res.json({ success: true, task: serializeTask(await get('SELECT * FROM project_tasks WHERE id = ?', [id])) });
});

router.delete('/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await run('DELETE FROM project_tasks WHERE id = ?', [id]);
  return res.json({ success: true });
});

// Portfolio CMS
router.get('/portfolio', async (_req, res) => {
  const rows = await all('SELECT * FROM portfolio_projects ORDER BY sort_order ASC');
  return res.json({ success: true, portfolio: rows.map(serializePortfolio) });
});

router.post('/portfolio', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const title = sanitizeText(data.title, 180);
  if (!title) return res.status(400).json({ success: false, error: 'Title is required.' });
  let slug = sanitizeText(data.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 120);
  if (await get('SELECT id FROM portfolio_projects WHERE slug = ?', [slug])) {
    slug = `${slug}-${shortHex(5).toLowerCase()}`;
  }
  const itemId = await insertReturningId(
    `INSERT INTO portfolio_projects
     (slug, title, tagline, category, badge, description, architecture, features_json, technologies_json, metrics_json, sample_code, accent_color, demo_url, github_url, is_featured, is_concept, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug, title, sanitizeText(data.tagline || title, 255),
      sanitizeText(data.category || 'Web Applications', 80),
      sanitizeText(data.badge || 'Concept Architecture', 80),
      sanitizeText(data.description || '', 4000),
      sanitizeText(data.architecture || '', 2000),
      JSON.stringify(data.features || []), JSON.stringify(data.technologies || []), JSON.stringify(data.metrics || []),
      data.sample_code || '', sanitizeText(data.accent_color || '#00d2ff', 30),
      sanitizeText(data.demo_url || '', 300), sanitizeText(data.github_url || '', 300),
      boolParam(data.is_featured !== false), boolParam(data.is_concept !== false),
      parseInt(data.sort_order, 10) || 0, nowIso(),
    ]
  );
  await logAudit(req, 'portfolio_created', `portfolio:${itemId}`, { slug });
  return res.status(201).json({ success: true, project: serializePortfolio(await get('SELECT * FROM portfolio_projects WHERE id = ?', [itemId])) });
});

router.patch('/portfolio/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const item = await get('SELECT * FROM portfolio_projects WHERE id = ?', [id]);
  if (!item) return res.status(404).json({ success: false, error: 'Project not found.' });
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  await run(
    `UPDATE portfolio_projects SET title=?, tagline=?, category=?, badge=?, description=?, architecture=?, accent_color=?, github_url=?, features_json=?, technologies_json=?, metrics_json=?, is_featured=?, is_concept=? WHERE id=?`,
    [
      'title' in data ? sanitizeText(data.title, 180) : item.title,
      'tagline' in data ? sanitizeText(data.tagline, 255) : item.tagline,
      'category' in data ? sanitizeText(data.category, 80) : item.category,
      'badge' in data ? sanitizeText(data.badge, 80) : item.badge,
      'description' in data ? sanitizeText(data.description, 4000) : item.description,
      'architecture' in data ? sanitizeText(data.architecture, 2000) : item.architecture,
      'accent_color' in data ? sanitizeText(data.accent_color, 30) : item.accent_color,
      'github_url' in data ? sanitizeText(data.github_url, 300) : item.github_url,
      'features' in data ? JSON.stringify(data.features) : item.features_json,
      'technologies' in data ? JSON.stringify(data.technologies) : item.technologies_json,
      'metrics' in data ? JSON.stringify(data.metrics) : item.metrics_json,
      'is_featured' in data ? boolParam(data.is_featured) : item.is_featured,
      'is_concept' in data ? boolParam(data.is_concept) : item.is_concept,
      id,
    ]
  );
  await logAudit(req, 'portfolio_updated', `portfolio:${id}`);
  return res.json({ success: true, project: serializePortfolio(await get('SELECT * FROM portfolio_projects WHERE id = ?', [id])) });
});

router.delete('/portfolio/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await run('DELETE FROM portfolio_projects WHERE id = ?', [id]);
  await logAudit(req, 'portfolio_deleted', `portfolio:${id}`);
  return res.json({ success: true });
});

// Services CMS
router.get('/services', async (_req, res) => {
  const rows = await all('SELECT * FROM services_catalog ORDER BY sort_order ASC');
  return res.json({ success: true, services: rows.map(serializeService) });
});

router.post('/services', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const title = sanitizeText(data.title, 140);
  if (!title) return res.status(400).json({ success: false, error: 'Service title is required.' });
  const slug = sanitizeText(data.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 100);
  const svcId = await insertReturningId(
    `INSERT INTO services_catalog (slug, title, badge, short_desc, full_desc, features_json, benefits_json, technologies_json, starting_price_usd, delivery_window, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug, title, sanitizeText(data.badge || 'Custom Solution', 60),
      sanitizeText(data.short_desc || '', 1000), sanitizeText(data.full_desc || '', 3000),
      JSON.stringify(data.features || []), JSON.stringify(data.benefits || []), JSON.stringify(data.technologies || []),
      data.starting_price_usd ? parseInt(data.starting_price_usd, 10) : null,
      sanitizeText(data.delivery_window, 80) || null, boolParam(true), parseInt(data.sort_order, 10) || 0,
    ]
  );
  return res.status(201).json({ success: true, service: serializeService(await get('SELECT * FROM services_catalog WHERE id = ?', [svcId])) });
});

router.patch('/services/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const svc = await get('SELECT * FROM services_catalog WHERE id = ?', [id]);
  if (!svc) return res.status(404).json({ success: false, error: 'Service not found.' });
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  await run(
    `UPDATE services_catalog SET title=?, badge=?, short_desc=?, full_desc=?, delivery_window=?, starting_price_usd=?, is_active=?, features_json=?, benefits_json=?, technologies_json=? WHERE id=?`,
    [
      'title' in data ? sanitizeText(data.title, 140) : svc.title,
      'badge' in data ? sanitizeText(data.badge, 60) : svc.badge,
      'short_desc' in data ? sanitizeText(data.short_desc, 1000) : svc.short_desc,
      'full_desc' in data ? sanitizeText(data.full_desc, 3000) : svc.full_desc,
      'delivery_window' in data ? sanitizeText(data.delivery_window, 80) : svc.delivery_window,
      'starting_price_usd' in data ? (data.starting_price_usd ? parseInt(data.starting_price_usd, 10) : null) : svc.starting_price_usd,
      'is_active' in data ? boolParam(data.is_active) : svc.is_active,
      'features' in data ? JSON.stringify(data.features) : svc.features_json,
      'benefits' in data ? JSON.stringify(data.benefits) : svc.benefits_json,
      'technologies' in data ? JSON.stringify(data.technologies) : svc.technologies_json,
      id,
    ]
  );
  return res.json({ success: true, service: serializeService(await get('SELECT * FROM services_catalog WHERE id = ?', [id])) });
});

router.delete('/services/:id', async (req, res) => {
  await run('DELETE FROM services_catalog WHERE id = ?', [parseInt(req.params.id, 10)]);
  return res.json({ success: true });
});

// Testimonials CMS
router.get('/testimonials', async (_req, res) => {
  const rows = await all('SELECT * FROM testimonials ORDER BY id DESC');
  return res.json({ success: true, testimonials: rows.map(serializeTestimonial) });
});

router.post('/testimonials', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const tid = await insertReturningId(
    `INSERT INTO testimonials (author_name, author_role, company, region, quote, rating, project_type, is_demo, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sanitizeText(data.author_name || 'Client', 120),
      sanitizeText(data.author_role || 'Stakeholder', 120),
      sanitizeText(data.company || 'Partner Company', 120),
      sanitizeText(data.region || 'International', 80),
      sanitizeText(data.quote || '', 2000),
      Math.max(1, Math.min(5, parseInt(data.rating, 10) || 5)),
      sanitizeText(data.project_type, 120) || null,
      boolParam(Boolean(data.is_demo)),
      boolParam(data.is_published !== false),
      nowIso(),
    ]
  );
  return res.status(201).json({ success: true, testimonial: serializeTestimonial(await get('SELECT * FROM testimonials WHERE id = ?', [tid])) });
});

router.patch('/testimonials/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const item = await get('SELECT * FROM testimonials WHERE id = ?', [id]);
  if (!item) return res.status(404).json({ success: false, error: 'Testimonial not found.' });
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  await run(
    'UPDATE testimonials SET author_name=?, author_role=?, company=?, region=?, quote=?, project_type=?, is_demo=?, is_published=? WHERE id=?',
    [
      'author_name' in data ? sanitizeText(data.author_name, 120) : item.author_name,
      'author_role' in data ? sanitizeText(data.author_role, 120) : item.author_role,
      'company' in data ? sanitizeText(data.company, 120) : item.company,
      'region' in data ? sanitizeText(data.region, 80) : item.region,
      'quote' in data ? sanitizeText(data.quote, 2000) : item.quote,
      'project_type' in data ? sanitizeText(data.project_type, 120) : item.project_type,
      'is_demo' in data ? boolParam(data.is_demo) : item.is_demo,
      'is_published' in data ? boolParam(data.is_published) : item.is_published,
      id,
    ]
  );
  return res.json({ success: true, testimonial: serializeTestimonial(await get('SELECT * FROM testimonials WHERE id = ?', [id])) });
});

router.delete('/testimonials/:id', async (req, res) => {
  await run('DELETE FROM testimonials WHERE id = ?', [parseInt(req.params.id, 10)]);
  return res.json({ success: true });
});

// Quotations, Invoices & Communications
router.get('/quotations', async (_req, res) => {
  const rows = await all('SELECT * FROM quotations ORDER BY created_at DESC');
  return res.json({ success: true, quotations: rows.map(serializeQuotation) });
});

router.post('/quotations', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const qid = await insertReturningId(
    `INSERT INTO quotations (quote_number, client_email, client_name, project_title, items_json, currency, total_amount, status, valid_until, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `DNX-Q-${compactYm()}-${shortHex(4)}`,
      sanitizeText(data.client_email, 150).toLowerCase(),
      sanitizeText(data.client_name, 120),
      sanitizeText(data.project_title, 180),
      JSON.stringify(data.items || []),
      sanitizeText(data.currency || 'USD', 10).toUpperCase(),
      Number(data.total_amount || 0),
      sanitizeText(data.status || 'Sent', 30),
      sanitizeText(data.valid_until, 40) || null,
      sanitizeText(data.notes, 2000) || null,
      nowIso(),
    ]
  );
  return res.status(201).json({ success: true, quotation: serializeQuotation(await get('SELECT * FROM quotations WHERE id = ?', [qid])) });
});

router.get('/invoices', async (_req, res) => {
  const [invs, txns] = await Promise.all([
    all('SELECT * FROM invoices ORDER BY created_at DESC'),
    all('SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT 50'),
  ]);
  return res.json({
    success: true,
    invoices: invs.map(serializeInvoice),
    transactions: txns.map(serializeTransaction),
  });
});

router.post('/invoices', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const clientEmail = sanitizeText(data.client_email, 150).toLowerCase();
  const clientName = sanitizeText(data.client_name, 120);
  const amount = Number(data.amount || 0);
  if (!(clientEmail && amount > 0)) {
    return res.status(400).json({ success: false, error: 'client_email and positive amount are required.' });
  }
  const invId = await insertReturningId(
    `INSERT INTO invoices (invoice_number, client_email, client_name, project_id, description, currency, amount, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `DNX-INV-${compactYmd()}-${shortHex(4)}`,
      clientEmail, clientName || clientEmail.split('@')[0],
      data.project_id ? parseInt(data.project_id, 10) : null,
      sanitizeText(data.description || 'Software Engineering Milestone', 300),
      sanitizeText(data.currency || 'USD', 10).toUpperCase(),
      amount, 'Pending', nowIso(),
    ]
  );
  await logAudit(req, 'invoice_created', `invoice:${invId}`, { amount, currency: sanitizeText(data.currency || 'USD', 10).toUpperCase() });
  return res.status(201).json({ success: true, invoice: serializeInvoice(await get('SELECT * FROM invoices WHERE id = ?', [invId])) });
});

router.get('/communications', async (_req, res) => {
  const rows = await all('SELECT * FROM communication_logs ORDER BY created_at DESC LIMIT 60');
  return res.json({ success: true, communications: rows.map(serializeCommLog) });
});

router.post('/communications', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const channel = sanitizeText(data.channel || 'email', 30).toLowerCase();
  const recipient = sanitizeText(data.recipient, 150);
  const subject = sanitizeText(data.subject || 'Update from DEVNEXUS TECH', 200);
  const body = sanitizeText(data.body, 4000);

  let result;
  let status;
  if (channel === 'email') {
    result = await sendEmail(recipient, subject, `<p>${escapeHtml(body)}</p>`);
    status = result.sent ? 'sent' : 'pending_config';
  } else if (channel === 'whatsapp') {
    result = await sendWhatsappMessage({ toNumber: recipient, textBody: body });
    status = result.sent ? 'sent' : 'pending_config';
  } else {
    result = { sent: true, detail: 'Internal note logged.' };
    status = 'logged';
  }

  const entryId = await insertReturningId(
    `INSERT INTO communication_logs (client_email, channel, direction, subject, summary, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [recipient, channel, 'outbound', subject, body.slice(0, 1000), status, nowIso()]
  );
  return res.json({ success: true, result, entry: serializeCommLog(await get('SELECT * FROM communication_logs WHERE id = ?', [entryId])) });
});

// Settings, Integrations & Audit Logs
router.get('/settings', async (_req, res) => {
  const rows = await all('SELECT * FROM site_settings');
  const settings = {};
  for (const r of rows) settings[r.key] = serializeSetting(r).value;
  return res.json({ success: true, settings });
});

router.put('/settings', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  const ts = nowIso();
  for (const [key, val] of Object.entries(data)) {
    const cleanKey = sanitizeText(key, 100);
    const serialized = JSON.stringify(val);
    if (await get('SELECT key FROM site_settings WHERE key = ?', [cleanKey])) {
      await run('UPDATE site_settings SET value_json = ?, updated_at = ? WHERE key = ?', [serialized, ts, cleanKey]);
    } else {
      await run('INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?)', [cleanKey, serialized, ts]);
    }
  }
  await logAudit(req, 'settings_updated', 'site_settings', { keys: Object.keys(data) });
  return res.json({ success: true });
});

router.get('/integrations', (_req, res) => {
  return res.json({ success: true, integrations: getIntegrationStatus() });
});

router.post('/integrations/test', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const target = sanitizeText(body.target, 40).toLowerCase();
  if (target === 'appwrite') return res.json({ success: true, result: await testAppwriteConnection() });
  if (target === 'n8n') return res.json({ success: true, result: await dispatchN8nEvent('system.test', { ping: 'devnexus' }) });
  if (target === 'clickup') return res.json({ success: true, result: await testClickupConnection() });
  if (target === 'jira') return res.json({ success: true, result: await testJiraConnection() });
  return res.json({ success: true, result: getIntegrationStatus()[target] || { configured: false } });
});

router.get('/audit-logs', async (_req, res) => {
  const logs = await all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
  return res.json({ success: true, logs: logs.map(serializeAuditLog) });
});

// DEVNEXUS AI Management Endpoints
router.get('/ai/settings', async (_req, res) => {
  return res.json({ success: true, settings: await getAiSettings() });
});

router.put('/ai/settings', async (req, res) => {
  const data = req.body && typeof req.body === 'object' ? req.body : {};
  await updateAiSetting(data);
  await logAudit(req, 'ai_settings_updated', 'ai_settings', { keys: Object.keys(data) });
  return res.json({ success: true, settings: await getAiSettings() });
});

router.get('/ai/conversations', async (req, res) => {
  const convos = await getAllConversations(req.query.channel || null, 100);
  return res.json({ success: true, total: convos.length, conversations: convos });
});

router.get('/ai/conversations/:id/messages', async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 50;
  const messages = await getConversationHistory(req.params.id, limit);
  return res.json({ success: true, conversation_id: req.params.id, messages });
});

router.post('/ai/conversations/:id/toggle', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const enable = body.is_ai_enabled !== false;
  const status = enable ? 'active' : 'paused';
  await setConversationAiStatus(req.params.id, enable, status);
  await logAudit(req, 'ai_conversation_toggled', `conversation:${req.params.id}`, { is_ai_enabled: enable });
  return res.json({ success: true, conversation_id: req.params.id, is_ai_enabled: enable, status });
});

router.post('/ai/conversations/:id/reply', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const text = sanitizeText(body.text, 2000);
  const channel = sanitizeText(body.channel || 'website', 20);
  const recipient = sanitizeText(body.recipient, 40);
  if (!text) return res.status(400).json({ success: false, error: 'Reply text is required.' });

  const msg = await saveMessage({
    conversationId: req.params.id,
    senderType: 'human_agent',
    channel,
    content: text,
    modeUsed: 'human_takeover',
  });
  if (channel === 'whatsapp' && recipient) {
    await sendWhatsappMessage({ toNumber: recipient, textBody: text });
  }
  await logAudit(req, 'human_agent_reply_sent', `conversation:${req.params.id}`, { channel });
  return res.json({ success: true, message: msg });
});

router.get('/leads', async (req, res) => {
  const leads = await getLeads({ limit: 100, status: req.query.status || null });
  return res.json({ success: true, total: leads.length, leads });
});

router.patch('/leads', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const leadId = body.lead_id || body.id;
  if (!leadId) return res.status(400).json({ success: false, error: 'lead_id is required.' });
  const updates = {};
  for (const k of ['status', 'priority', 'notes', 'score']) {
    if (k in body) updates[k] = body[k];
  }
  const ok = await updateLead(String(leadId), updates);
  await logAudit(req, 'lead_updated', `lead:${leadId}`, updates);
  return res.json({ success: ok });
});

router.get('/knowledge-base', (_req, res) => {
  return res.json({ success: true, items: FALLBACK_STORE.knowledge_base });
});

router.post('/knowledge-base', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const newItem = {
    id: `kb-${shortHex(6).toLowerCase()}`,
    category: sanitizeText(body.category || 'general', 40),
    title: sanitizeText(body.title || 'Article', 140),
    content: sanitizeText(body.content || '', 4000),
    tags: Array.isArray(body.tags) ? body.tags : [],
  };
  FALLBACK_STORE.knowledge_base.push(newItem);
  await logAudit(req, 'knowledge_item_added', `kb:${newItem.id}`);
  return res.status(201).json({ success: true, item: newItem });
});

router.delete('/knowledge-base', async (req, res) => {
  const itemId = req.query.id;
  FALLBACK_STORE.knowledge_base = FALLBACK_STORE.knowledge_base.filter((k) => k.id !== itemId);
  await logAudit(req, 'knowledge_item_deleted', `kb:${itemId}`);
  return res.json({ success: true });
});

router.get('/handovers', async (req, res) => {
  return res.json({ success: true, handovers: await getHandovers(req.query.status || null) });
});

router.post('/handovers', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (!body.handover_id) return res.status(400).json({ success: false, error: 'handover_id is required.' });
  await resolveHandover(body.handover_id, body.conversation_id || null);
  await logAudit(req, 'handover_resolved', `handover:${body.handover_id}`);
  return res.json({ success: true, message: 'Handover marked resolved. AI assistant resumed.' });
});

router.get('/notifications', async (_req, res) => {
  return res.json({ success: true, notifications: await getNotifications(50) });
});

router.get('/ai/analytics', async (_req, res) => {
  const [convos, leads, notifs, aiSettings] = await Promise.all([
    getAllConversations(null, 1000),
    getLeads({ limit: 1000 }),
    getNotifications(1000),
    getAiSettings(),
  ]);

  const channelCounts = {};
  for (const c of convos) {
    const ch = c.channel || 'unknown';
    channelCounts[ch] = (channelCounts[ch] || 0) + 1;
  }
  const converted = leads.filter((l) => l.status === 'converted').length;
  return res.json({
    success: true,
    analytics: {
      conversations: { total: convos.length, by_channel: channelCounts },
      leads: {
        total: leads.length,
        high_priority: leads.filter((l) => l.priority === 'high').length,
        medium_priority: leads.filter((l) => l.priority === 'medium').length,
        low_priority: leads.filter((l) => l.priority === 'low').length,
        contacted: leads.filter((l) => ['contacted', 'qualified', 'converted'].includes(l.status)).length,
        converted,
        conversion_rate: leads.length ? Math.round((converted / leads.length) * 1000) / 10 : 0,
      },
      notifications: {
        total: notifs.length,
        unread: notifs.filter((n) => !n.is_read).length,
      },
      ai_health: {
        global_ai_enabled: aiSettings.is_global_ai_enabled !== false,
        default_provider: aiSettings.default_provider || 'openai',
      },
      generated_at: nowIso(),
    },
  });
});

module.exports = router;
