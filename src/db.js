'use strict';

/**
 * DEVNEXUS TECH — Dual-Driver Database Layer (PostgreSQL or pure-JS/WASM SQLite).
 * Zero native C++ addons so `npm install` succeeds reliably on Hostinger Node.js 22.x.
 */

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { Pool } = require('pg');
const { config } = require('./config');

let state = {
  engine: null, // 'sqlite' | 'postgresql'
  sqlDb: null,
  sqlitePath: null,
  pgPool: null,
  initialized: false,
};

function nowIso() {
  return new Date().toISOString();
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function toBool(val) {
  return val === true || val === 1 || val === '1' || val === 'true';
}

function pgPlaceholders(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function persistSqlite() {
  if (state.engine !== 'sqlite' || !state.sqlDb || !state.sqlitePath) return;
  const dir = path.dirname(state.sqlitePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${state.sqlitePath}.${process.pid}.tmp`;
  const data = Buffer.from(state.sqlDb.export());
  fs.writeFileSync(tmpPath, data);
  fs.renameSync(tmpPath, state.sqlitePath);
}

function sqliteAll(sql, params = []) {
  const stmt = state.sqlDb.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function sqliteRun(sql, params = []) {
  state.sqlDb.run(sql, params);
  const res = state.sqlDb.exec('SELECT last_insert_rowid() AS id, changes() AS changes');
  let lastID = null;
  let changes = 0;
  if (res.length && res[0].values.length) {
    lastID = res[0].values[0][0];
    changes = res[0].values[0][1];
  }
  persistSqlite();
  return { lastID, changes };
}

function getSchemaStatements(engine) {
  const idCol = engine === 'postgresql'
    ? 'id SERIAL PRIMARY KEY'
    : 'id INTEGER PRIMARY KEY AUTOINCREMENT';
  const boolTrue = engine === 'postgresql' ? 'TRUE' : '1';
  const boolFalse = engine === 'postgresql' ? 'FALSE' : '0';
  const floatType = engine === 'postgresql' ? 'DOUBLE PRECISION' : 'REAL';
  const boolType = engine === 'postgresql' ? 'BOOLEAN' : 'INTEGER';

  return [
    `CREATE TABLE IF NOT EXISTS inquiries (
      ${idCol},
      user_id VARCHAR(64),
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(40),
      company_name VARCHAR(140),
      country VARCHAR(80) NOT NULL DEFAULT 'Pakistan',
      project_type VARCHAR(120) NOT NULL,
      budget VARCHAR(80) NOT NULL,
      timeline VARCHAR(80),
      message TEXT NOT NULL,
      requirements_json TEXT,
      status VARCHAR(40) NOT NULL DEFAULT 'New',
      lead_score INTEGER,
      ai_summary TEXT,
      internal_notes TEXT,
      source VARCHAR(60) DEFAULT 'contact_form',
      client_ip VARCHAR(50),
      user_agent VARCHAR(255),
      created_at TEXT NOT NULL,
      updated_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_inquiries_email ON inquiries(email)`,
    `CREATE INDEX IF NOT EXISTS idx_inquiries_user_id ON inquiries(user_id)`,

    `CREATE TABLE IF NOT EXISTS clients (
      ${idCol},
      appwrite_user_id VARCHAR(64) UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(150) NOT NULL UNIQUE,
      phone VARCHAR(40),
      company_name VARCHAR(140),
      country VARCHAR(80),
      auth_provider VARCHAR(40) DEFAULT 'email',
      avatar_url VARCHAR(500),
      status VARCHAR(40) NOT NULL DEFAULT 'Active',
      notes TEXT,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS projects (
      ${idCol},
      client_id INTEGER REFERENCES clients(id),
      appwrite_user_id VARCHAR(64),
      client_email VARCHAR(150) NOT NULL,
      title VARCHAR(180) NOT NULL,
      service_type VARCHAR(120) NOT NULL,
      stage VARCHAR(60) NOT NULL DEFAULT 'Discovery',
      progress_pct INTEGER NOT NULL DEFAULT 10,
      budget_usd ${floatType},
      deadline VARCHAR(40),
      description TEXT,
      milestones_json TEXT,
      internal_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_projects_email ON projects(client_email)`,

    `CREATE TABLE IF NOT EXISTS project_tasks (
      ${idCol},
      project_id INTEGER NOT NULL REFERENCES projects(id),
      title VARCHAR(200) NOT NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Todo',
      priority VARCHAR(30) NOT NULL DEFAULT 'Medium',
      due_date VARCHAR(40),
      assignee VARCHAR(100),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON project_tasks(project_id)`,

    `CREATE TABLE IF NOT EXISTS portfolio_projects (
      ${idCol},
      slug VARCHAR(120) NOT NULL UNIQUE,
      title VARCHAR(180) NOT NULL,
      tagline VARCHAR(255) NOT NULL,
      category VARCHAR(80) NOT NULL,
      badge VARCHAR(80) NOT NULL DEFAULT 'Architectural Concept',
      description TEXT NOT NULL,
      architecture TEXT NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]',
      technologies_json TEXT NOT NULL DEFAULT '[]',
      metrics_json TEXT NOT NULL DEFAULT '[]',
      sample_code TEXT,
      accent_color VARCHAR(30) NOT NULL DEFAULT '#00d2ff',
      demo_url VARCHAR(300),
      github_url VARCHAR(300),
      is_featured ${boolType} NOT NULL DEFAULT ${boolTrue},
      is_concept ${boolType} NOT NULL DEFAULT ${boolTrue},
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS services_catalog (
      ${idCol},
      slug VARCHAR(100) NOT NULL UNIQUE,
      title VARCHAR(140) NOT NULL,
      badge VARCHAR(60) NOT NULL DEFAULT 'Enterprise Ready',
      short_desc TEXT NOT NULL,
      full_desc TEXT NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]',
      benefits_json TEXT NOT NULL DEFAULT '[]',
      technologies_json TEXT NOT NULL DEFAULT '[]',
      starting_price_usd INTEGER,
      delivery_window VARCHAR(80),
      is_active ${boolType} NOT NULL DEFAULT ${boolTrue},
      sort_order INTEGER NOT NULL DEFAULT 0
    )`,

    `CREATE TABLE IF NOT EXISTS testimonials (
      ${idCol},
      author_name VARCHAR(120) NOT NULL,
      author_role VARCHAR(120) NOT NULL,
      company VARCHAR(120) NOT NULL,
      region VARCHAR(80) NOT NULL,
      quote TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      project_type VARCHAR(120),
      is_demo ${boolType} NOT NULL DEFAULT ${boolTrue},
      is_published ${boolType} NOT NULL DEFAULT ${boolTrue},
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS quotations (
      ${idCol},
      quote_number VARCHAR(40) NOT NULL UNIQUE,
      client_email VARCHAR(150) NOT NULL,
      client_name VARCHAR(120) NOT NULL,
      project_title VARCHAR(180) NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]',
      currency VARCHAR(10) NOT NULL DEFAULT 'USD',
      total_amount ${floatType} NOT NULL DEFAULT 0,
      status VARCHAR(30) NOT NULL DEFAULT 'Draft',
      valid_until VARCHAR(40),
      notes TEXT,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS invoices (
      ${idCol},
      invoice_number VARCHAR(40) NOT NULL UNIQUE,
      client_email VARCHAR(150) NOT NULL,
      client_name VARCHAR(120) NOT NULL,
      project_id INTEGER REFERENCES projects(id),
      description VARCHAR(300) NOT NULL,
      currency VARCHAR(10) NOT NULL DEFAULT 'USD',
      amount ${floatType} NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'Pending',
      provider VARCHAR(40),
      provider_session_id VARCHAR(180),
      payment_url VARCHAR(500),
      created_at TEXT NOT NULL,
      paid_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_invoices_email ON invoices(client_email)`,

    `CREATE TABLE IF NOT EXISTS payment_transactions (
      ${idCol},
      invoice_id INTEGER REFERENCES invoices(id),
      provider VARCHAR(40) NOT NULL,
      external_id VARCHAR(180),
      amount ${floatType} NOT NULL DEFAULT 0,
      currency VARCHAR(10) NOT NULL DEFAULT 'USD',
      status VARCHAR(40) NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS communication_logs (
      ${idCol},
      client_email VARCHAR(150) NOT NULL,
      channel VARCHAR(40) NOT NULL,
      direction VARCHAR(20) NOT NULL DEFAULT 'outbound',
      subject VARCHAR(200),
      summary TEXT NOT NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'logged',
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS site_settings (
      key VARCHAR(100) PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
      ${idCol},
      actor_id VARCHAR(80),
      actor_email VARCHAR(150),
      actor_role VARCHAR(40),
      action VARCHAR(100) NOT NULL,
      resource VARCHAR(120) NOT NULL,
      details_json TEXT,
      ip_address VARCHAR(50),
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS processed_webhooks (
      external_id VARCHAR(180) PRIMARY KEY,
      channel VARCHAR(40) NOT NULL,
      received_at TEXT NOT NULL
    )`,
  ];
}

async function initDb() {
  if (state.initialized) return state;

  const dbUrl = config.DATABASE_URL;
  if (dbUrl && (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://'))) {
    state.engine = 'postgresql';
    const normalizedUrl = dbUrl.startsWith('postgres://')
      ? dbUrl.replace('postgres://', 'postgresql://')
      : dbUrl;
    state.pgPool = new Pool({
      connectionString: normalizedUrl,
      ssl: normalizedUrl.includes('localhost') || normalizedUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });
    for (const stmt of getSchemaStatements('postgresql')) {
      await state.pgPool.query(stmt);
    }
  } else {
    state.engine = 'sqlite';
    const sqliteTarget = dbUrl.startsWith('sqlite:///')
      ? dbUrl.slice('sqlite:///'.length)
      : config.SQLITE_PATH;
    state.sqlitePath = path.resolve(sqliteTarget);
    const SQL = await initSqlJs();
    if (fs.existsSync(state.sqlitePath)) {
      const fileBuf = fs.readFileSync(state.sqlitePath);
      state.sqlDb = new SQL.Database(fileBuf);
    } else {
      state.sqlDb = new SQL.Database();
    }
    state.sqlDb.run('PRAGMA foreign_keys = ON;');
    for (const stmt of getSchemaStatements('sqlite')) {
      state.sqlDb.run(stmt);
    }
    persistSqlite();
  }

  state.initialized = true;
  return state;
}

async function all(sql, params = []) {
  if (!state.initialized) await initDb();
  if (state.engine === 'postgresql') {
    const res = await state.pgPool.query(pgPlaceholders(sql), params);
    return res.rows;
  }
  return sqliteAll(sql, params);
}

async function get(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0] || null;
}

async function run(sql, params = []) {
  if (!state.initialized) await initDb();
  if (state.engine === 'postgresql') {
    const pgSql = pgPlaceholders(sql);
    const res = await state.pgPool.query(pgSql, params);
    const first = res.rows && res.rows[0];
    return { lastID: first ? first.id : null, changes: res.rowCount || 0 };
  }
  return sqliteRun(sql, params);
}

async function insertReturningId(sql, params = []) {
  if (!state.initialized) await initDb();
  if (state.engine === 'postgresql') {
    const pgSql = `${pgPlaceholders(sql)} RETURNING id`;
    const res = await state.pgPool.query(pgSql, params);
    return res.rows[0] ? res.rows[0].id : null;
  }
  const res = sqliteRun(sql, params);
  return res.lastID;
}

function getEngineName() {
  return state.engine || 'uninitialized';
}

async function closeDb() {
  if (state.engine === 'postgresql' && state.pgPool) {
    await state.pgPool.end();
    state.pgPool = null;
  }
  if (state.engine === 'sqlite' && state.sqlDb) {
    persistSqlite();
    state.sqlDb.close();
    state.sqlDb = null;
  }
  state.initialized = false;
  state.engine = null;
}

// Row serializers matching Python SQLAlchemy .to_dict() contracts
function serializeInquiry(row, includePrivate = false) {
  if (!row) return null;
  const data = {
    id: row.id,
    user_id: row.user_id || null,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone || null,
    company_name: row.company_name || null,
    country: row.country,
    project_type: row.project_type,
    budget: row.budget,
    timeline: row.timeline || null,
    message: row.message,
    requirements: parseJsonSafe(row.requirements_json, {}),
    status: row.status,
    source: row.source || 'contact_form',
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
  };
  if (includePrivate) {
    data.lead_score = row.lead_score ?? null;
    data.ai_summary = row.ai_summary || null;
    data.internal_notes = row.internal_notes || null;
    data.client_ip = row.client_ip || null;
  }
  return data;
}

function serializeClient(row) {
  if (!row) return null;
  return {
    id: row.id,
    appwrite_user_id: row.appwrite_user_id || null,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone || null,
    company_name: row.company_name || null,
    country: row.country || null,
    auth_provider: row.auth_provider || 'email',
    avatar_url: row.avatar_url || null,
    status: row.status || 'Active',
    notes: row.notes || null,
    created_at: row.created_at || null,
  };
}

function serializeProject(row, includePrivate = false) {
  if (!row) return null;
  const data = {
    id: row.id,
    client_id: row.client_id ?? null,
    appwrite_user_id: row.appwrite_user_id || null,
    client_email: row.client_email,
    title: row.title,
    service_type: row.service_type,
    stage: row.stage,
    progress_pct: row.progress_pct,
    budget_usd: row.budget_usd ?? null,
    deadline: row.deadline || null,
    description: row.description || null,
    milestones: parseJsonSafe(row.milestones_json, []),
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
  };
  if (includePrivate) {
    data.internal_notes = row.internal_notes || null;
  }
  return data;
}

function serializeTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    project_id: row.project_id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    due_date: row.due_date || null,
    assignee: row.assignee || null,
    created_at: row.created_at || null,
  };
}

function serializePortfolio(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    category: row.category,
    badge: row.badge,
    description: row.description,
    architecture: row.architecture,
    features: parseJsonSafe(row.features_json, []),
    technologies: parseJsonSafe(row.technologies_json, []),
    metrics: parseJsonSafe(row.metrics_json, []),
    sample_code: row.sample_code || '',
    accent_color: row.accent_color,
    demo_url: row.demo_url || '',
    github_url: row.github_url || '',
    is_featured: toBool(row.is_featured),
    is_concept: toBool(row.is_concept),
    sort_order: row.sort_order,
  };
}

function serializeService(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    badge: row.badge,
    short_desc: row.short_desc,
    full_desc: row.full_desc,
    features: parseJsonSafe(row.features_json, []),
    benefits: parseJsonSafe(row.benefits_json, []),
    technologies: parseJsonSafe(row.technologies_json, []),
    starting_price_usd: row.starting_price_usd ?? null,
    delivery_window: row.delivery_window || null,
    is_active: toBool(row.is_active),
    sort_order: row.sort_order,
  };
}

function serializeTestimonial(row) {
  if (!row) return null;
  return {
    id: row.id,
    author_name: row.author_name,
    author_role: row.author_role,
    company: row.company,
    region: row.region,
    quote: row.quote,
    rating: row.rating,
    project_type: row.project_type || null,
    is_demo: toBool(row.is_demo),
    is_published: toBool(row.is_published),
    created_at: row.created_at || null,
  };
}

function serializeQuotation(row) {
  if (!row) return null;
  return {
    id: row.id,
    quote_number: row.quote_number,
    client_email: row.client_email,
    client_name: row.client_name,
    project_title: row.project_title,
    items: parseJsonSafe(row.items_json, []),
    currency: row.currency,
    total_amount: row.total_amount,
    status: row.status,
    valid_until: row.valid_until || null,
    notes: row.notes || null,
    created_at: row.created_at || null,
  };
}

function serializeInvoice(row) {
  if (!row) return null;
  return {
    id: row.id,
    invoice_number: row.invoice_number,
    client_email: row.client_email,
    client_name: row.client_name,
    project_id: row.project_id ?? null,
    description: row.description,
    currency: row.currency,
    amount: row.amount,
    status: row.status,
    provider: row.provider || null,
    provider_session_id: row.provider_session_id || null,
    payment_url: row.payment_url || null,
    created_at: row.created_at || null,
    paid_at: row.paid_at || null,
  };
}

function serializeTransaction(row) {
  if (!row) return null;
  return {
    id: row.id,
    invoice_id: row.invoice_id ?? null,
    provider: row.provider,
    external_id: row.external_id || null,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    metadata: parseJsonSafe(row.metadata_json, {}),
    created_at: row.created_at || null,
  };
}

function serializeCommLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    client_email: row.client_email,
    channel: row.channel,
    direction: row.direction,
    subject: row.subject || null,
    summary: row.summary,
    status: row.status,
    created_at: row.created_at || null,
  };
}

function serializeSetting(row) {
  if (!row) return null;
  return {
    key: row.key,
    value: parseJsonSafe(row.value_json, row.value_json),
    updated_at: row.updated_at || null,
  };
}

function serializeAuditLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    actor_id: row.actor_id || null,
    actor_email: row.actor_email || null,
    actor_role: row.actor_role || null,
    action: row.action,
    resource: row.resource,
    details: parseJsonSafe(row.details_json, {}),
    ip_address: row.ip_address || null,
    created_at: row.created_at || null,
  };
}

function boolParam(val) {
  return state.engine === 'postgresql' ? Boolean(val) : (val ? 1 : 0);
}

module.exports = {
  initDb,
  all,
  get,
  run,
  insertReturningId,
  getEngineName,
  closeDb,
  nowIso,
  parseJsonSafe,
  boolParam,
  toBool,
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
};
