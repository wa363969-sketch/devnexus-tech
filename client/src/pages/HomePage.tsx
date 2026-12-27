import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  Globe2,
  Layers,
  Mail,
  MessageSquare,
  Palette,
  Rocket,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Workflow,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import NetworkHeroCanvas from '../components/NetworkHeroCanvas';
import InteractiveArchitectureConsole from '../components/InteractiveArchitectureConsole';
import ProjectEstimator from '../components/ProjectEstimator';
import {
  COMPANY,
  DEVELOPMENT_PROCESS,
  FALLBACK_PORTFOLIO,
  FAQ_ITEMS,
  ONE_LINE_SERVICES,
  TECHNOLOGIES,
  WHY_CHOOSE_US,
  type CoreBuildService,
} from '../data/companyData';
import { KNOWLEDGE_ARTICLES } from '../data/knowledgeHubData';
import { trackConversionEvent } from '../lib/analytics';
import { buildBreadcrumbSchema, buildFaqSchema } from '../lib/structuredData';
import type { PortfolioProject, ServiceItem, TestimonialItem } from '../types';

interface HomePageProps {
  services?: ServiceItem[];
  portfolio?: PortfolioProject[];
  testimonials?: TestimonialItem[];
}

const SERVICE_ICONS: Record<CoreBuildService['icon'], React.ComponentType<{ className?: string }>> = {
  globe: Globe2,
  layers: Layers,
  smartphone: Smartphone,
  cpu: Cpu,
  rocket: Rocket,
  bot: Bot,
  database: Database,
  palette: Palette,
  search: Search,
};

export default function HomePage({ portfolio, testimonials }: HomePageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activePillar, setActivePillar] = useState<'software' | 'ai' | 'webapps' | 'ecommerce'>('software');

  const activePortfolio = (portfolio && portfolio.length > 0 ? portfolio : FALLBACK_PORTFOLIO).slice(0, 4);
  const verifiedTestimonials = (testimonials || []).filter((t) => !t.is_demo && t.is_published !== false);

  const homeSchemas = useMemo(
    () => [
      buildBreadcrumbSchema([{ name: 'Home', path: '/' }]),
      buildFaqSchema(FAQ_ITEMS),
    ],
    []
  );

  const expertisePillars = {
    software: {
      title: 'Custom Software & ERP/CRM Systems',
      eyebrow: '01 • BESPOKE SOFTWARE ARCHITECTURE',
      summary:
        'Tailored software solutions, custom ERP workflows, and centralized CRM systems engineered around clean relational schemas instead of brittle spreadsheets.',
      bullets: [
        'Normalized PostgreSQL, Supabase & Appwrite data modeling',
        'Role-Based Access Control (RBAC) with immutable audit trails',
        'Clean Python & Node.js API layers with 100% client source ownership',
      ],
      serviceLink: '/services#custom-software-development',
    },
    ai: {
      title: 'AI Integration, Chatbots & Automation',
      eyebrow: '02 • INTELLIGENT WORKFLOWS',
      summary:
        'Practical artificial intelligence powered by server-side OpenAI and Google Gemini APIs, wired into AI Chatbots, WhatsApp Cloud API, and n8n automation.',
      bullets: [
        'Server-side LLM gateway (zero browser API key exposure)',
        'Automated lead triage, FAQ answering & omnichannel handoff',
        'HMAC-SHA256 secured n8n CRM & follow-up orchestration',
      ],
      serviceLink: '/services#ai-integration-automation',
    },
    webapps: {
      title: 'SaaS Platforms & Web Applications',
      eyebrow: '03 • FULL-STACK DIGITAL PRODUCTS',
      summary:
        'Multi-tenant SaaS products, mobile companion apps, and web portals engineered with React, Next.js, TypeScript, and OAuth 2.0 security.',
      bullets: [
        'Verified Google OAuth 2.0 & tenant-scoped workspace isolation',
        'Responsive design verified across 320px smartphones to 4K monitors',
        'Technical SEO, Core Web Vitals optimization & security headers',
      ],
      serviceLink: '/services#saas-development',
    },
    ecommerce: {
      title: 'Global & Regional E-Commerce Systems',
      eyebrow: '04 • DIGITAL COMMERCE',
      summary:
        'Conversion-focused web storefronts connecting Stripe, PayPal, and Payoneer international billing alongside regional wallets and automated inventory control.',
      bullets: [
        'Multi-currency catalogs for US, UK, Canada, Europe & Pakistan buyers',
        'Signature-verified checkout webhooks & atomic inventory locking',
        'Automated order confirmations via Email & WhatsApp Cloud API',
      ],
      serviceLink: '/services#web-application-development',
    },
  };

  return (
    <>
      <SeoHead
        title="DevNexus Tech — Turning Ideas Into Powerful Digital Solutions"
        description="DevNexus Tech (Dream. Develop. Deploy.) is an independent software development studio building modern websites, web apps, SaaS platforms, mobile apps, ERP/CRM systems, and AI automation for global startups and SMBs."
        canonicalPath="/"
        keywords="DevNexus Tech, Software Development Company, Custom Software Development, Website Development Services, SaaS Development, AI Automation Services, Mobile App Development, ERP CRM Development"
        structuredData={homeSchemas}
      />

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-slate-50 dark:bg-navy-950 architectural-grid border-b border-slate-200 dark:border-slate-800/80">
        <NetworkHeroCanvas />
        <div className="absolute -top-24 left-1/3 w-[520px] h-[360px] bg-sky-500/10 dark:bg-electric-500/12 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-28 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5 sm:space-y-6 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span>{COMPANY.tagline} • {COMPANY.slogan}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-mono bg-white/85 dark:bg-navy-900/85 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <Globe2 className="w-3.5 h-3.5 text-sky-600 dark:text-electric-400 shrink-0" />
                  <span>US • UK • CA • Europe • Global</span>
                </span>
              </div>

              <h1 className="font-display fluid-hero-title font-bold tracking-tight text-slate-950 dark:text-white break-words">
                Turning Ideas Into Powerful{' '}
                <span className="text-gradient">Digital Solutions.</span>
              </h1>

              <p className="text-base sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {COMPANY.heroSubtext}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  to="/start-project"
                  onClick={() => trackConversionEvent('cta_click', 'hero_start_your_project')}
                  className="inline-flex items-center justify-center gap-2.5 px-7 min-h-[48px] py-3.5 rounded-xl font-semibold text-sm sm:text-base text-white dark:text-navy-950 bg-gradient-to-r from-sky-600 to-blue-600 dark:from-electric-400 dark:to-electric-500 hover:opacity-95 shadow-glow-md transition-all"
                >
                  <span>Start Your Project</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/services"
                  onClick={() => trackConversionEvent('cta_click', 'hero_explore_services')}
                  className="inline-flex items-center justify-center gap-2.5 px-7 min-h-[48px] py-3.5 rounded-xl font-semibold text-sm sm:text-base text-slate-800 dark:text-white bg-white/90 dark:bg-navy-900/90 border border-slate-300 dark:border-slate-700 hover:border-sky-500/60 transition-all"
                >
                  <span>Explore Our Services</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-electric-400 shrink-0" />
                  <span>HTTPS, CSP &amp; Zero-Leak APIs</span>
                </div>
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-600 dark:text-electric-400 shrink-0" />
                  <span>OpenAI • Gemini • n8n</span>
                </div>
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-sky-600 dark:text-electric-400 shrink-0" />
                  <span>100% Client IP Ownership</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0">
              <InteractiveArchitectureConsole />
            </div>
          </div>
        </div>
      </section>

      {/* 2. SERVICES OVERVIEW — WHAT WE BUILD (9 One-Line Services) */}
      <section className="py-20 sm:py-24 bg-white dark:bg-navy-900/40 border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
                Core Services
              </span>
              <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                What We Build
              </h2>
              <p className="text-slate-600 dark:text-slate-300 mt-2.5 text-sm sm:text-base">
                End-to-end digital solutions designed to help businesses build, grow, and scale.
              </p>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-semibold text-sky-600 dark:text-electric-400 border border-sky-500/25 bg-sky-500/5 hover:bg-sky-500/10 transition-colors shrink-0 self-start md:self-auto"
            >
              <span>Explore Detailed Service Specs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {ONE_LINE_SERVICES.map((svc) => {
              const Icon = SERVICE_ICONS[svc.icon];
              return (
                <article
                  key={svc.slug}
                  className="architectural-card rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-electric-400 shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-navy-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
                        {svc.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      {svc.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {svc.oneLineDesc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <Link
                      to={`/services#${svc.slug}`}
                      onClick={() => trackConversionEvent('service_inquiry_click', svc.slug)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-electric-400 hover:underline min-h-[38px]"
                    >
                      <span>Learn More</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to={`/start-project?service=${encodeURIComponent(svc.title)}`}
                      onClick={() => trackConversionEvent('service_inquiry_click', `quote_${svc.slug}`)}
                      className="text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white min-h-[38px] inline-flex items-center"
                    >
                      Request Quote
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. ABOUT DEVNEXUS TECH (Honest Independent Business Positioning) */}
      <section className="py-20 bg-slate-50 dark:bg-navy-950 border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
              Independent Engineering Studio
            </span>
            <h2 className="font-display fluid-section-title font-bold tracking-tight text-slate-900 dark:text-white">
              Direct Architect Collaboration. Built for Global Standards.
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm sm:text-base">
              DevNexus Tech is an independent software development studio founded by {COMPANY.founder.name}, focused on
              helping international startups, SMBs, and entrepreneurs across the United States, United Kingdom, Canada,
              Europe, and Pakistan launch reliable digital products.
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm sm:text-base">
              We operate transparently—zero inflated agency headcount claims, zero fabricated client testimonials, and
              clear technical documentation from planning through launch.
            </p>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-600 dark:text-electric-400 hover:underline min-h-[42px]"
            >
              <span>Read About DevNexus Tech &amp; Shabeer Ahmed</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { title: 'Brand Tagline', val: COMPANY.tagline, note: COMPANY.slogan },
              { title: 'Core Capabilities', val: 'Web, SaaS, Mobile & AI', note: 'Custom engineering + ERP/CRM' },
              { title: 'Accountability', val: 'Founder-Led Delivery', note: 'Direct architect communication' },
              { title: 'Integrity Policy', val: 'Zero Fabricated Claims', note: 'Honest concepts & live code' },
            ].map((item) => (
              <div key={item.title} className="architectural-card rounded-2xl p-5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {item.title}
                </div>
                <div className="font-display font-bold text-base text-slate-900 dark:text-white mt-1.5">
                  {item.val}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SPECIALIZED PRACTICE AREAS */}
      <section className="py-20 sm:py-24 bg-white dark:bg-navy-900/50 border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
              Technical Architecture
            </span>
            <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
              How Our Systems Turn Complexity Into Clarity
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                { id: 'software', label: 'Custom Software & ERP/CRM', icon: Code2 },
                { id: 'ai', label: 'AI Integration & Automation', icon: Bot },
                { id: 'webapps', label: 'SaaS & Web Platforms', icon: Layers },
                { id: 'ecommerce', label: 'Global E-commerce Systems', icon: ShoppingBag },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActivePillar(id)}
                className={`flex items-center gap-3 p-4 min-h-[52px] rounded-2xl text-left border transition-all cursor-pointer ${
                  activePillar === id
                    ? 'bg-slate-900 dark:bg-navy-800 text-white border-sky-500/60 shadow-glow-sm'
                    : 'bg-slate-50 dark:bg-navy-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-sky-500/40'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${activePillar === id ? 'text-electric-400' : 'text-sky-600 dark:text-slate-400'}`} />
                <span className="font-display font-semibold text-sm">{label}</span>
              </button>
            ))}
          </div>

          <div className="architectural-card rounded-3xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs font-mono text-sky-600 dark:text-electric-400 font-semibold">
                {expertisePillars[activePillar].eyebrow}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {expertisePillars[activePillar].title}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm sm:text-base">
                {expertisePillars[activePillar].summary}
              </p>
              <div className="space-y-2.5 pt-2">
                {expertisePillars[activePillar].bullets.map((b) => (
                  <div key={b} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 flex flex-wrap gap-3">
                <Link
                  to={expertisePillars[activePillar].serviceLink}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 hover:opacity-95"
                >
                  <span>Explore Service Details</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/start-project"
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white hover:border-sky-500/50"
                >
                  <span>Book a Consultation</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
                <Code2 className="w-5 h-5 text-sky-600 dark:text-electric-400 mb-2" />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">Custom Software &amp; ERP</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Bespoke CRMs, ERPs &amp; PostgreSQL APIs.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
                <Workflow className="w-5 h-5 text-sky-600 dark:text-electric-400 mb-2" />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">AI &amp; Automation</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">OpenAI, Gemini, RAG &amp; n8n workflows.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
                <Layers className="w-5 h-5 text-sky-600 dark:text-electric-400 mb-2" />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">SaaS &amp; Web Apps</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">React, Next.js &amp; multi-tenant security.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
                <Smartphone className="w-5 h-5 text-sky-600 dark:text-electric-400 mb-2" />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">Mobile &amp; SEO</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Android/iOS apps &amp; technical SEO speed.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SELECTED PROJECTS (Transparent Concept Blueprints) */}
      <section className="py-20 sm:py-24 bg-slate-50 dark:bg-navy-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
                Selected Projects
              </span>
              <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                Architectural Concepts &amp; System Blueprints
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Clearly labelled reference architectures built to demonstrate real software craftsmanship—never misrepresented as commercial client contracts.
              </p>
            </div>
            <Link
              to="/portfolio"
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-600 dark:text-electric-400 hover:underline min-h-[42px] shrink-0"
            >
              <span>View Portfolio Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activePortfolio.map((proj) => (
              <Link
                key={proj.slug}
                to={`/portfolio/${proj.slug}`}
                className="architectural-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="text-xs font-mono text-sky-600 dark:text-electric-400 font-semibold uppercase">
                      {proj.category}
                    </span>
                    <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      {proj.badge}
                    </span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-electric-400 transition-colors">
                    {proj.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {proj.description}
                  </p>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.technologies.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-electric-400 shrink-0">
                    <span>Case Study</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. TECHNOLOGIES & TOOLS */}
      <section className="py-20 bg-white dark:bg-navy-900/40 border-y border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
                Technology &amp; Capabilities
              </span>
              <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                Production Stack Chosen for Longevity
              </h2>
            </div>
            <Link
              to="/technologies"
              className="text-sm font-semibold text-sky-600 dark:text-electric-400 hover:underline inline-flex items-center gap-1.5 min-h-[42px]"
            >
              <span>Explore Full Technology Matrix</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TECHNOLOGIES.map((tech) => (
              <div key={tech.name} className="architectural-card rounded-2xl p-5">
                <div className="flex items-center gap-2 text-sky-600 dark:text-electric-400 font-mono text-[11px] uppercase mb-2">
                  <Cpu className="w-3.5 h-3.5 shrink-0" />
                  <span>{tech.category}</span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{tech.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{tech.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. DEVELOPMENT PROCESS */}
      <section className="py-20 sm:py-24 bg-slate-50 dark:bg-navy-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
              Development Process
            </span>
            <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
              Six Clear Milestones From Idea to Production
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DEVELOPMENT_PROCESS.map((stage) => (
              <div key={stage.step} className="architectural-card rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-2xl font-bold text-sky-600 dark:text-electric-400">{stage.step}</span>
                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-navy-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800">
                      {stage.window}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">{stage.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">{stage.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  {stage.deliverables.map((d) => (
                    <div key={d} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-electric-400 shrink-0" />
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. WHY CHOOSE DEVNEXUS + INTERACTIVE ESTIMATOR */}
      <section className="py-20 sm:py-24 bg-white dark:bg-navy-900/40 border-y border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div>
            <div className="max-w-2xl mb-10">
              <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
                Why Choose DevNexus Tech
              </span>
              <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                Built on Engineering Integrity &amp; Direct Accountability
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {WHY_CHOOSE_US.map((item) => (
                <div key={item.title} className="architectural-card rounded-2xl p-6">
                  <span className="inline-block text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-electric-400 border border-sky-500/20 mb-3">
                    {item.tag}
                  </span>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>

          <ProjectEstimator />
        </div>
      </section>

      {/* 9. KNOWLEDGE HUB & TECHNICAL INSIGHTS PREVIEW */}
      <section className="py-20 bg-slate-50 dark:bg-navy-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Knowledge Center &amp; Guides</span>
              </span>
              <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                Practical Software, SaaS &amp; AI Architecture Guides
              </h2>
            </div>
            <Link
              to="/insights"
              className="text-sm font-semibold text-sky-600 dark:text-electric-400 hover:underline inline-flex items-center gap-1.5 min-h-[42px]"
            >
              <span>Browse All Guides &amp; Answers</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {KNOWLEDGE_ARTICLES.slice(0, 3).map((article) => (
              <Link
                key={article.slug}
                to={`/insights/${article.slug}`}
                className="architectural-card rounded-2xl p-6 flex flex-col justify-between group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span className="text-sky-600 dark:text-electric-400">{article.cluster}</span>
                    <span>{article.readingTime}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-electric-400 transition-colors">
                    {article.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                    {article.directAnswer}
                  </p>
                </div>
                <span className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-electric-400">
                  <span>Read Full Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CLIENT FEEDBACK POLICY (Strictly Genuine Only) */}
      <section className="py-14 bg-white dark:bg-navy-900/40 border-y border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {verifiedTestimonials.length > 0 ? (
            <div className="space-y-8">
              <div>
                <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
                  Verified Client Reviews
                </span>
                <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
                  Feedback From Delivered Engagements
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {verifiedTestimonials.map((t, idx) => (
                  <div key={t.id || idx} className="architectural-card rounded-2xl p-6 flex flex-col justify-between">
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                    <div className="pt-4 mt-5 border-t border-slate-200 dark:border-slate-800">
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{t.author_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t.author_role} • {t.company}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="architectural-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs font-mono uppercase tracking-widest text-emerald-700 dark:text-emerald-300 font-semibold">
                  Authentic Trust Standard
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Zero Fake Reviews. Verified Client Testimonials Only.
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  As an independent software studio accepting founding clients, DevNexus Tech never publishes invented
                  ratings or placeholder agency reviews. Verified endorsements are added strictly after real project launches.
                </p>
              </div>
              <Link
                to="/portfolio"
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white hover:border-sky-500/60 shrink-0"
              >
                <span>Inspect Concept Architectures</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 11. FREQUENTLY ASKED QUESTIONS */}
      <section className="py-20 sm:py-24 bg-slate-50 dark:bg-navy-950 border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-electric-400 font-semibold">
              Frequently Asked Questions
            </span>
            <h2 className="font-display fluid-section-title font-bold text-slate-900 dark:text-white mt-2">
              Clarity Before You Start
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((faq, idx) => {
              const open = openFaq === idx;
              return (
                <div key={faq.q} className="architectural-card rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="w-full flex items-center justify-between gap-4 p-5 min-h-[56px] text-left font-semibold text-sm sm:text-base text-slate-900 dark:text-white cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-sky-600 dark:text-electric-400 transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/faq"
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-600 dark:text-electric-400 hover:underline min-h-[42px]"
            >
              <span>View Complete FAQ &amp; Answer Center</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 12. CONTACT & CONVERSION SECTION */}
      <section className="py-20 bg-slate-900 dark:bg-navy-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-sky-600/15 via-transparent to-blue-600/15 pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-electric-500/10 border border-electric-400/30 text-electric-400 text-xs font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{COMPANY.tagline.toUpperCase()}</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
            Ready to Build Your Digital Solution?
          </h2>
          <p className="text-slate-300 max-w-2xl mx-auto text-sm sm:text-base">
            Discuss your website, SaaS product, mobile application, or AI workflow directly with Shabeer Ahmed via project portal, email, or WhatsApp.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-2">
            <Link
              to="/start-project"
              onClick={() => trackConversionEvent('consultation_request', 'footer_cta_start_project')}
              className="inline-flex items-center justify-center gap-2 px-7 min-h-[48px] rounded-xl font-bold text-sm text-navy-950 bg-gradient-to-r from-electric-400 to-electric-500 shadow-glow-md hover:opacity-95"
            >
              <span>Start Your Project</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={COMPANY.contact.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackConversionEvent('whatsapp_click', 'home_cta_whatsapp')}
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl font-semibold text-sm text-white border border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20"
            >
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <span>WhatsApp Chat</span>
            </a>
            <a
              href={`mailto:${COMPANY.contact.directEmail}?subject=${encodeURIComponent('DevNexus Tech Consultation Request')}`}
              onClick={() => trackConversionEvent('email_click', 'home_cta_email')}
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl font-semibold text-sm text-white border border-slate-600 hover:border-electric-400"
            >
              <Mail className="w-4 h-4 text-electric-400" />
              <span>{COMPANY.contact.directEmail}</span>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
