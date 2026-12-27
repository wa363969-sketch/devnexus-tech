import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Globe2,
  HelpCircle,
  Layers,
  Palette,
  Rocket,
  Search,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { ONE_LINE_SERVICES, type CoreBuildService } from '../data/companyData';
import { trackConversionEvent } from '../lib/analytics';
import { buildBreadcrumbSchema, buildFaqSchema, buildServiceSchema } from '../lib/structuredData';
import type { ServiceItem } from '../types';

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

export default function ServicesPage({ services }: { services?: ServiceItem[] }) {
  const dbMap = useMemo(() => new Map((services || []).map((s) => [s.slug, s])), [services]);

  const serviceSchemas = useMemo(() => {
    const allFaqs = ONE_LINE_SERVICES.flatMap((s) => s.faqs);
    return [
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Services', path: '/services' },
      ]),
      ...ONE_LINE_SERVICES.map((svc) =>
        buildServiceSchema({
          slug: svc.slug,
          title: svc.title,
          short_desc: svc.oneLineDesc,
        })
      ),
      buildFaqSchema(allFaqs),
    ];
  }, []);

  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-screen">
      <SeoHead
        title="Software, Web, SaaS, Mobile & AI Services — DevNexus Tech"
        description="Explore all 9 software development & AI automation services by DevNexus Tech: Website Development, Web Apps, Mobile Apps, Custom Software, SaaS, AI Automation, ERP/CRM, UI/UX Design, and SEO Optimization."
        canonicalPath="/services"
        keywords="Website Development Services, Web Application Development, Mobile App Development Company, Custom Software Development, SaaS Development Company, AI Automation Services, Custom CRM Development"
        structuredData={serviceSchemas}
      />

      <section className="py-16 sm:py-20 bg-white dark:bg-navy-900/40 border-b border-slate-200 dark:border-slate-800/80 architectural-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-600 dark:text-electric-400 font-semibold uppercase mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>What We Build • End-to-End Capabilities</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 dark:text-white leading-tight">
              Software, Web, SaaS &amp; AI Automation Services.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-4 leading-relaxed">
              Every service is engineered by founder Shabeer Ahmed with clean semantics, secure authentication, transparent milestones, and 100% client intellectual property ownership for international startups and SMBs.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {ONE_LINE_SERVICES.map((s) => (
                <a
                  key={s.slug}
                  href={`#${s.slug}`}
                  className="px-3 min-h-[38px] inline-flex items-center rounded-xl text-xs font-mono bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-500/60"
                >
                  {s.title}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {ONE_LINE_SERVICES.map((svc, idx) => {
            const Icon = SERVICE_ICONS[svc.icon];
            const dbItem = dbMap.get(svc.catalogSlug);

            return (
              <article
                id={svc.slug}
                key={svc.slug}
                className="architectural-card rounded-3xl p-6 sm:p-10 scroll-mt-24 space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-electric-400">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-sm font-bold text-sky-600 dark:text-electric-400">
                        0{idx + 1}
                      </span>
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-electric-400 border border-sky-500/20">
                        {svc.badge}
                      </span>
                    </div>

                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                      {svc.title}
                    </h2>

                    <p className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                      {svc.oneLineDesc}
                    </p>

                    <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      <p>
                        <strong className="text-slate-900 dark:text-white">What it is:</strong> {svc.whatItIs}
                      </p>
                      <p>
                        <strong className="text-slate-900 dark:text-white">Who needs it:</strong> {svc.whoNeedsIt}
                      </p>
                      <p>
                        <strong className="text-slate-900 dark:text-white">Process:</strong> {svc.processSummary}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {svc.technologies.map((tech) => (
                        <span
                          key={tech}
                          className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>

                    {dbItem && (
                      <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {dbItem.starting_price_usd && (
                          <span>
                            Indicative start from{' '}
                            <strong className="text-slate-900 dark:text-white">
                              ${dbItem.starting_price_usd.toLocaleString()} USD
                            </strong>{' '}
                            (non-binding)
                          </span>
                        )}
                        {dbItem.delivery_window && <span>Typical Timeline: {dbItem.delivery_window}</span>}
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap gap-3">
                      <Link
                        to={`/start-project?service=${encodeURIComponent(svc.title)}`}
                        onClick={() => trackConversionEvent('service_inquiry_click', svc.slug)}
                        className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 hover:opacity-95 shadow-glow-sm"
                      >
                        <span>Start {svc.title} Project</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to={`/contact?service=${encodeURIComponent(svc.title)}`}
                        className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500/60"
                      >
                        <span>Request Consultation</span>
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-navy-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                        <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                          Problems It Solves
                        </h3>
                        <div className="space-y-2.5">
                          {svc.problemsSolved.map((p) => (
                            <div key={p} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                              <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-electric-400 shrink-0 mt-0.5" />
                              <span>{p}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-navy-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                        <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                          Key Business Outcomes
                        </h3>
                        <div className="space-y-2.5">
                          {svc.benefits.map((b) => (
                            <div key={b} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {svc.faqs.length > 0 && (
                      <div className="p-5 rounded-2xl bg-sky-500/5 border border-sky-500/20 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-sky-700 dark:text-electric-400">
                          <HelpCircle className="w-4 h-4" />
                          <span>Service FAQ</span>
                        </div>
                        <div className="space-y-3">
                          {svc.faqs.map((faq) => (
                            <div key={faq.q} className="space-y-1">
                              <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{faq.q}</h4>
                              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                {faq.a}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
