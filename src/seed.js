'use strict';

/**
 * DEVNEXUS TECH — Default Database Seed Data.
 * Seeds 9 services, 5 concept portfolio architectures, 3 clearly labelled demo testimonials,
 * and baseline site settings if the database tables are empty.
 */

const { get, run, nowIso, boolParam } = require('./db');

const DEFAULT_SERVICES = [
  {
    slug: 'website-development',
    title: 'Website Development',
    badge: 'Core Practice',
    short_desc: 'High-performance, accessible corporate and conversion-focused websites built with modern semantics and Core Web Vitals optimization.',
    full_desc: 'DEVNEXUS TECH engineers crisp, search-optimized, ultra-fast websites designed for ambitious Pakistani and international enterprises.',
    features: [
      'Custom responsive UI across mobile, tablet, and desktop',
      'SEO metadata, Open Graph, JSON-LD schema & sitemap architecture',
      'Sub-second asset delivery & Lighthouse performance tuning',
      'CRM-connected inquiry capture & multi-channel notifications',
      'Light/Dark architectural theming & WCAG accessibility',
    ],
    benefits: [
      'Immediate enterprise credibility with international buyers',
      'Higher organic search visibility and conversion efficiency',
      'Clean, maintainable codebase with 100% IP transfer',
    ],
    technologies: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'HTML5/CSS3'],
    starting_price_usd: 900,
    delivery_window: '2 – 4 Weeks',
    sort_order: 1,
  },
  {
    slug: 'web-application-development',
    title: 'Web Application Development',
    badge: 'Full-Stack',
    short_desc: 'Scalable SaaS products, client portals, and multi-tenant web applications engineered with resilient APIs and clean state modeling.',
    full_desc: 'From MVP launches to multi-tenant platforms, we architect secure React/Next.js frontends coupled with Node.js, Python, or Appwrite backends.',
    features: [
      'Real-time authentication, OAuth 2.0 & Role-Based Access Control',
      'PostgreSQL / Appwrite database modeling & REST/GraphQL APIs',
      'Multi-currency payment orchestration & webhook verification',
      'Automated testing, CI/CD pipelines & cloud deployment',
    ],
    benefits: [
      'Architected to scale from initial launch to high concurrency',
      'Zero vendor lock-in with clean Git documentation',
      'Transparent sprint milestones and staging previews',
    ],
    technologies: ['React', 'Next.js', 'TypeScript', 'Node.js', 'Python', 'PostgreSQL', 'Appwrite'],
    starting_price_usd: 2400,
    delivery_window: '4 – 8 Weeks',
    sort_order: 2,
  },
  {
    slug: 'ecommerce-development',
    title: 'E-commerce Development',
    badge: 'Global & Local Commerce',
    short_desc: 'Global and Pakistani storefronts with Stripe, PayPal, Payoneer, JazzCash, and Easypaisa readiness plus live inventory sync.',
    full_desc: 'Sell globally and locally with custom storefronts featuring dynamic catalog filtering, multi-currency pricing, and automated fulfillment pipelines.',
    features: [
      'Multi-currency pricing & dynamic facet product search',
      'Stripe, PayPal, Payoneer, JazzCash & Easypaisa checkout adapters',
      'Inventory locking, order tracking & automated email receipts',
      'Merchant analytics & admin catalog management console',
    ],
    benefits: [
      'Seamless checkout experience for US/UK/EU and Pakistani shoppers',
      'Reduced cart abandonment with fast mobile-first flows',
      'Automated order notifications via Email & WhatsApp',
    ],
    technologies: ['React', 'Next.js', 'Node.js', 'PostgreSQL', 'Stripe', 'PayPal'],
    starting_price_usd: 1800,
    delivery_window: '3 – 6 Weeks',
    sort_order: 3,
  },
  {
    slug: 'custom-software-development',
    title: 'Custom Software Development',
    badge: 'Bespoke Systems',
    short_desc: 'Tailor-made internal platforms, ERP modules, and specialized operational tools engineered around your exact business rules.',
    full_desc: 'When off-the-shelf SaaS tools create operational friction, DEVNEXUS TECH builds bespoke software tailored to your workflows, compliance, and scale.',
    features: [
      'Domain-driven architecture & normalized SQL/Appwrite schemas',
      'Custom calculation engines, reporting & PDF/CSV exports',
      'Granular RBAC permissions & immutable audit logs',
      'Legacy system modernization & data migration pipelines',
    ],
    benefits: [
      'Eliminates spreadsheet chaos and manual errors',
      '100% alignment with proprietary company processes',
      'Complete source code ownership with zero per-seat fees',
    ],
    technologies: ['Python', 'Node.js', 'PostgreSQL', 'Appwrite', 'TypeScript', 'Git'],
    starting_price_usd: 2800,
    delivery_window: '5 – 10 Weeks',
    sort_order: 4,
  },
  {
    slug: 'ai-chatbots',
    title: 'AI Chatbots',
    badge: 'OpenAI & Gemini',
    short_desc: 'Context-aware conversational assistants powered by OpenAI and Google Gemini with strict server-side security and lead capture.',
    full_desc: 'Deploy intelligent customer support, inquiry qualification, and knowledge-base assistants across your website and WhatsApp workflows.',
    features: [
      'Server-side OpenAI & Google Gemini API orchestration',
      'Retrieval-grounded responses tailored to company docs',
      'Automated lead capture, scoring & CRM handoff',
      'Rate limiting, prompt guardrails & graceful fallback flows',
    ],
    benefits: [
      '24/7 instant responses across global time zones',
      'Pre-qualified client briefs before human discovery calls',
      'Zero API key exposure in browser client bundles',
    ],
    technologies: ['Node.js', 'Python', 'OpenAI API', 'Gemini API', 'React'],
    starting_price_usd: 1200,
    delivery_window: '2 – 4 Weeks',
    sort_order: 5,
  },
  {
    slug: 'ai-automation',
    title: 'AI Automation',
    badge: 'n8n Workflows',
    short_desc: 'End-to-end business process automation connecting CRMs, Email, WhatsApp, invoicing, and LLMs through n8n webhooks.',
    full_desc: 'Automate repetitive triage, client onboarding, follow-up reminders, and data enrichment using resilient n8n workflows and AI agents.',
    features: [
      'n8n visual workflow orchestration & HMAC-secured webhooks',
      'AI-assisted lead qualification & automated reply drafting',
      'WhatsApp Business Cloud & transactional email triggers',
      'Cross-app syncing across Slack, Notion, Sheets & PostgreSQL',
    ],
    benefits: [
      'Saves dozens of manual operations hours every week',
      'Faster lead response SLAs under 60 seconds',
      'Deterministic retry handling & audit logging',
    ],
    technologies: ['n8n', 'Node.js', 'Python', 'OpenAI', 'Gemini', 'REST Webhooks'],
    starting_price_usd: 1000,
    delivery_window: '1 – 3 Weeks',
    sort_order: 6,
  },
  {
    slug: 'admin-dashboard-development',
    title: 'Admin Dashboard Development',
    badge: 'Operations Control',
    short_desc: 'Executive command centers for CRM lead tracking, project milestones, invoicing, analytics, and team permissions.',
    full_desc: 'Centralize operational visibility with high-clarity dashboards featuring real-time metrics, role-based access, and multi-entity management.',
    features: [
      'Executive KPI analytics, pipelines & stage progression',
      'CRM lead management, internal notes & quotation tools',
      'Invoice tracking, payment reconciliation & audit logs',
      'Protected admin routes & server-verified authorization',
    ],
    benefits: [
      'Single source of truth for leadership & ops teams',
      'Real-time oversight over revenue, leads & deadlines',
      'Reduced administrative overhead and faster decisions',
    ],
    technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Appwrite', 'PostgreSQL'],
    starting_price_usd: 1900,
    delivery_window: '3 – 6 Weeks',
    sort_order: 7,
  },
  {
    slug: 'ui-ux-design',
    title: 'UI/UX Design',
    badge: 'Figma Systems',
    short_desc: 'Distinctive, enterprise-grade interface systems, wireframes, and interactive prototypes crafted in Figma before a line of code ships.',
    full_desc: 'We craft original visual identities, dark/light design token libraries, and conversion-focused user journeys free from generic template patterns.',
    features: [
      'User journey mapping & high-clarity information architecture',
      'Interactive Figma component libraries & design tokens',
      'Responsive breakpoint blueprints (mobile, tablet, desktop)',
      'Motion choreography & accessible contrast validation',
    ],
    benefits: [
      'Validates product UX early before engineering investment',
      'Cohesive, memorable brand differentiation',
      'Faster frontend handoff with exact design specs',
    ],
    technologies: ['Figma', 'Design Tokens', 'Framer Motion', 'Tailwind CSS'],
    starting_price_usd: 800,
    delivery_window: '1 – 3 Weeks',
    sort_order: 8,
  },
  {
    slug: 'api-integration',
    title: 'API Integration',
    badge: 'Systems Connectivity',
    short_desc: 'Secure integration of Appwrite, Stripe, PayPal, JazzCash, Easypaisa, WhatsApp Cloud, OpenAI, Gemini, and n8n webhooks.',
    full_desc: 'Connect third-party ecosystems reliably with server-side secret isolation, webhook signature verification, rate limiting, and error resilience.',
    features: [
      'Payment gateways (Stripe, PayPal, JazzCash, Easypaisa, Payoneer)',
      'OAuth 2.0 authentication & Appwrite backend synchronization',
      'Messaging APIs (Resend, SendGrid, WhatsApp Cloud API)',
      'HMAC-SHA256 webhook verification & rate-limited REST proxies',
    ],
    benefits: [
      'Zero exposed credentials in browser code',
      'Production-grade error recovery and auditability',
      'Clear API documentation and testing harnesses',
    ],
    technologies: ['Node.js', 'Python', 'REST APIs', 'Webhooks', 'Appwrite', 'n8n'],
    starting_price_usd: 750,
    delivery_window: '1 – 3 Weeks',
    sort_order: 9,
  },
];

const DEFAULT_PORTFOLIO = [
  {
    slug: 'enterprise-logistics-portal',
    title: 'Enterprise Logistics Management Portal',
    tagline: 'Mission-Critical Freight Dispatch & Real-Time Route Telemetry',
    category: 'Custom Software',
    badge: 'Concept Architecture',
    description: 'Architectural concept for a commercial freight command center featuring live dispatch scheduling, GPS corridor telemetry, driver compliance tracking, and automated manifest auditing.',
    architecture: 'REST backend with PostgreSQL relational models, live coordinate interpolation simulator, and React TypeScript operations dashboard.',
    features: [
      'Real-time dispatch scheduling with corridor waypoints',
      'Interactive GPS route telemetry with speed & ETA tracking',
      'Driver compliance & duty status controls',
      'Fleet fuel, payload & maintenance alerting',
      'Immutable audit log & regulatory manifest export',
    ],
    technologies: ['Node.js', 'PostgreSQL', 'React', 'TypeScript', 'Tailwind CSS', 'REST API'],
    metrics: [
      { label: 'Telemetry Target', value: '< 50ms' },
      { label: 'Data Model', value: 'ACID SQL' },
      { label: 'Status', value: 'Concept Demo' },
    ],
    sample_code: "app.post('/shipments/:id/telemetry', async (req, res) => {\n  const shipment = await getShipment(req.params.id);\n  const ratio = Math.min(100, shipment.progress + 10) / 100;\n  shipment.lat = shipment.originLat + (shipment.destLat - shipment.originLat) * ratio;\n  shipment.lng = shipment.originLng + (shipment.destLng - shipment.originLng) * ratio;\n  res.json(await saveShipment(shipment));\n});",
    accent_color: '#00d2ff',
    github_url: 'https://github.com/wa363969-sketch/enterprise-logistics-portal',
    is_featured: true,
    is_concept: true,
    sort_order: 1,
  },
  {
    slug: 'omniflow-saas-analytics',
    title: 'OmniFlow SaaS Analytics & Billing',
    tagline: 'Multi-Tenant Metrics Engine, Usage Metering & Subscription Webhooks',
    category: 'Web Applications',
    badge: 'Concept Architecture',
    description: 'Concept platform demonstrating multi-tenant SaaS isolation, MRR/ARR cohort reporting, real-time API metering, and webhook-driven Stripe subscription billing.',
    architecture: 'Multi-tenant database isolation paired with asynchronous usage event ingestion and a React + Framer Motion executive financial interface.',
    features: [
      'Multi-tenant tenant isolation and role permissions',
      'Live MRR, ARR, retention & cohort breakdown',
      'Signature-verified Stripe webhook billing lifecycle',
      'API usage metering with automated quota alerts',
      'Printable invoice and tax calculation ledger',
    ],
    technologies: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Stripe API'],
    metrics: [
      { label: 'Tenant Isolation', value: 'Row-Scoped' },
      { label: 'Billing Sync', value: 'HMAC Verified' },
      { label: 'Status', value: 'Concept Demo' },
    ],
    sample_code: "app.post('/billing/webhooks/stripe', (req, res) => {\n  const sig = req.get('Stripe-Signature') || '';\n  if (!verifyStripeHmac(req.rawBody, sig)) {\n    return res.status(401).json({ error: 'Invalid signature' });\n  }\n  syncTenantSubscription(req.body.data.object);\n  return res.json({ received: true });\n});",
    accent_color: '#38bdf8',
    github_url: 'https://github.com/wa363969-sketch/omniflow-saas-analytics',
    is_featured: true,
    is_concept: true,
    sort_order: 2,
  },
  {
    slug: 'nexus-ai-automation-desk',
    title: 'NexusAI Support & n8n Lead Engine',
    tagline: 'Gemini/OpenAI Qualification Assistant & Automated WhatsApp CRM Pipelines',
    category: 'AI & Automation',
    badge: 'Concept Architecture',
    description: 'Blueprint for an enterprise AI customer intake and lead qualification suite combining OpenAI/Gemini server-side inference with n8n, Resend, and WhatsApp Business Cloud triggers.',
    architecture: 'Server-side AI inference gateway backed by Appwrite Auth, PostgreSQL CRM tables, and HMAC-signed n8n webhook pipelines.',
    features: [
      'Server-side OpenAI & Google Gemini inquiry triage',
      'Structured lead scoring & scope summarization',
      'n8n outbound webhooks for WhatsApp & Email follow-ups',
      'Rate-limited public chat widget with human escalation',
      'Admin prompt tuning & audit trail inspection',
    ],
    technologies: ['Node.js', 'OpenAI API', 'Gemini API', 'n8n', 'Appwrite', 'React'],
    metrics: [
      { label: 'Key Exposure', value: 'Zero Client' },
      { label: 'Orchestration', value: 'n8n Webhooks' },
      { label: 'Status', value: 'Concept Demo' },
    ],
    sample_code: "async function qualifyInquiry(inquiry) {\n  const aiJson = await callGeminiOrOpenAI(buildQualificationPrompt(inquiry));\n  await dispatchN8nEvent('lead.qualified', {\n    inquiry_id: inquiry.id,\n    score: aiJson.score,\n    recommended_service: aiJson.service,\n  });\n  return aiJson;\n}",
    accent_color: '#22d3ee',
    github_url: '',
    is_featured: true,
    is_concept: true,
    sort_order: 3,
  },
  {
    slug: 'apex-health-telemedicine',
    title: 'Apex Health Telemedicine Suite',
    tagline: 'Encrypted Consultation Scheduling & Role-Gated Health Records',
    category: 'Web Applications',
    badge: 'Concept Architecture',
    description: 'Concept healthcare portal designed for appointment booking, encrypted WebRTC video consultations, electronic intake workflows, and strict clinician-patient access isolation.',
    architecture: 'Role-based JWT authorization layer, PostgreSQL audit records, and real-time consultation room signaling.',
    features: [
      'Patient booking & clinician availability synchronization',
      'Encrypted peer-to-peer WebRTC consultation rooms',
      'Structured EHR timeline & prescription notes',
      'Automated appointment reminders & intake forms',
      'Clinician verification & access audit trails',
    ],
    technologies: ['Node.js', 'React', 'PostgreSQL', 'WebRTC', 'TypeScript'],
    metrics: [
      { label: 'Access Control', value: 'Strict RBAC' },
      { label: 'Audit Trail', value: 'Every Read' },
      { label: 'Status', value: 'Concept Demo' },
    ],
    sample_code: "app.post('/rooms/:id/token', requireAuth, async (req, res) => {\n  const session = await findConsultation(req.params.id);\n  if (![session.doctor_id, session.patient_id].includes(req.currentUser.id)) {\n    return res.status(403).json({ error: 'Unauthorized consultation room access' });\n  }\n  return res.json({ token: issueEphemeralRoomToken(session) });\n});",
    accent_color: '#34d399',
    github_url: 'https://github.com/wa363969-sketch/apex-health-telemedicine',
    is_featured: true,
    is_concept: true,
    sort_order: 4,
  },
  {
    slug: 'shopcore-global-commerce',
    title: 'ShopCore Multi-Currency Storefront',
    tagline: 'Global & Pakistani Checkout with Stripe, PayPal, JazzCash & Easypaisa',
    category: 'E-commerce',
    badge: 'Concept Architecture',
    description: 'Concept commerce architecture supporting international USD/GBP/EUR buyers alongside Pakistani PKR checkouts, real-time SKU reservation, and admin fulfillment workflows.',
    architecture: 'Decoupled React TypeScript storefront backed by Node.js checkout APIs and signature-verified payment callbacks.',
    features: [
      'Multi-currency catalog & dynamic facet filtering',
      'Stripe, PayPal, JazzCash & Easypaisa checkout orchestration',
      'Atomic stock lock preventing overselling',
      'Automated invoice PDF & email confirmation pipeline',
      'Merchant operations & refund dashboard',
    ],
    technologies: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Stripe', 'PayPal'],
    metrics: [
      { label: 'Gateways', value: 'Global + PK' },
      { label: 'Inventory Lock', value: 'Atomic TX' },
      { label: 'Status', value: 'Concept Demo' },
    ],
    sample_code: "function createCheckout(invoice, provider) {\n  if (provider === 'stripe') return createStripeSession(invoice);\n  if (provider === 'jazzcash') return buildJazzcashHmacPayload(invoice);\n  throw new Error('Unsupported or unconfigured provider');\n}",
    accent_color: '#60a5fa',
    github_url: 'https://github.com/wa363969-sketch/shopcore-ecommerce',
    is_featured: true,
    is_concept: true,
    sort_order: 5,
  },
];

const DEFAULT_TESTIMONIALS = [
  {
    author_name: 'Sample Format — International SaaS Founder',
    author_role: 'Demo Testimonial Slot (UK / Europe)',
    company: 'Illustrative B2B Concept',
    region: 'United Kingdom (Demo)',
    quote: 'This space showcases how verified client feedback will appear once our founding international engagements ship. DEVNEXUS TECH prioritizes milestone clarity, clean Git handoffs, and transparent communication.',
    rating: 5,
    project_type: 'Web Application Development',
    is_demo: true,
    is_published: true,
  },
  {
    author_name: 'Sample Format — Operations Director',
    author_role: 'Demo Testimonial Slot (Pakistan Enterprise)',
    company: 'Illustrative Retail Concept',
    region: 'Pakistan (Demo)',
    quote: 'Clearly labelled demonstration testimonial: highlights our focus on combining local Pakistani payment gateways (JazzCash / Easypaisa) with modern React dashboards and n8n operational automation.',
    rating: 5,
    project_type: 'E-commerce & AI Automation',
    is_demo: true,
    is_published: true,
  },
  {
    author_name: 'Sample Format — Product Lead',
    author_role: 'Demo Testimonial Slot (North America)',
    company: 'Illustrative HealthTech Concept',
    region: 'United States / Canada (Demo)',
    quote: 'Clearly labelled demonstration testimonial: reflects our engineering standard—direct architect access, Appwrite authentication security, and zero fabricated agency claims.',
    rating: 5,
    project_type: 'AI Chatbots & Custom Software',
    is_demo: true,
    is_published: true,
  },
];

const DEFAULT_SETTINGS = {
  announcement: {
    enabled: true,
    badge: 'FOUNDING CLIENT SLOTS OPEN',
    text: 'Newly launched engineering studio accepting international & Pakistani software, AI & web projects.',
    cta_label: 'Start a Project',
    cta_href: '/start-project',
  },
  contact: {
    whatsapp_number: '923404942126',
    email: 'wa363969@gmail.com',
    company_email: 'wa363969@gmail.com',
    location: 'Pakistan • Serving Global Clients (UK, USA, Canada, UAE, Europe, Australia)',
  },
  seo: {
    site_title: 'DevNexus Tech — Turning Ideas Into Powerful Digital Solutions',
    meta_description: 'DevNexus Tech builds intelligent software, scalable web applications, e-commerce platforms, and AI automation solutions for clients in Pakistan and worldwide.',
  },
};

async function seedDefaults() {
  const svcCount = await get('SELECT COUNT(*) AS cnt FROM services_catalog');
  if (!svcCount || Number(svcCount.cnt) === 0) {
    for (const s of DEFAULT_SERVICES) {
      await run(
        `INSERT INTO services_catalog
         (slug, title, badge, short_desc, full_desc, features_json, benefits_json, technologies_json, starting_price_usd, delivery_window, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.slug, s.title, s.badge, s.short_desc, s.full_desc,
          JSON.stringify(s.features), JSON.stringify(s.benefits), JSON.stringify(s.technologies),
          s.starting_price_usd, s.delivery_window, boolParam(true), s.sort_order,
        ]
      );
    }
  }

  const portCount = await get('SELECT COUNT(*) AS cnt FROM portfolio_projects');
  if (!portCount || Number(portCount.cnt) === 0) {
    const ts = nowIso();
    for (const p of DEFAULT_PORTFOLIO) {
      await run(
        `INSERT INTO portfolio_projects
         (slug, title, tagline, category, badge, description, architecture, features_json, technologies_json, metrics_json, sample_code, accent_color, demo_url, github_url, is_featured, is_concept, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.slug, p.title, p.tagline, p.category, p.badge, p.description, p.architecture,
          JSON.stringify(p.features), JSON.stringify(p.technologies), JSON.stringify(p.metrics),
          p.sample_code, p.accent_color, '', p.github_url, boolParam(p.is_featured), boolParam(p.is_concept),
          p.sort_order, ts,
        ]
      );
    }
  }

  const testCount = await get('SELECT COUNT(*) AS cnt FROM testimonials');
  if (!testCount || Number(testCount.cnt) === 0) {
    const ts = nowIso();
    for (const t of DEFAULT_TESTIMONIALS) {
      await run(
        `INSERT INTO testimonials
         (author_name, author_role, company, region, quote, rating, project_type, is_demo, is_published, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          t.author_name, t.author_role, t.company, t.region, t.quote, t.rating,
          t.project_type, boolParam(t.is_demo), boolParam(t.is_published), ts,
        ]
      );
    }
  }

  const ts = nowIso();
  for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
    const existing = await get('SELECT key FROM site_settings WHERE key = ?', [key]);
    if (!existing) {
      await run(
        'INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?)',
        [key, JSON.stringify(val), ts]
      );
    }
  }
}

module.exports = { seedDefaults };
