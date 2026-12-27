import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, HelpCircle, Search } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { CATEGORIZED_AEO_FAQS } from '../data/knowledgeHubData';
import { buildBreadcrumbSchema, buildFaqSchema } from '../lib/structuredData';

export default function FaqPage() {
  const [query, setQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATEGORIZED_AEO_FAQS;
    return CATEGORIZED_AEO_FAQS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  const schemas = useMemo(() => {
    const allFaqs = CATEGORIZED_AEO_FAQS.flatMap((g) => g.items);
    return [
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'FAQ & Answers', path: '/faq' },
      ]),
      buildFaqSchema(allFaqs),
    ];
  }, []);

  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-screen">
      <SeoHead
        title="Software, SaaS, Website & AI Automation FAQs — DevNexus Tech"
        description="Direct, honest answers to common customer questions about website development cost, SaaS MVPs, AI business automation, ERP vs CRM, mobile apps, and working with DevNexus Tech."
        canonicalPath="/faq"
        keywords="Website development cost, SaaS MVP FAQ, AI automation questions, CRM vs ERP difference, software development timeline"
        structuredData={schemas}
      />

      <section className="py-16 sm:py-20 bg-white dark:bg-navy-900/40 border-b border-slate-200 dark:border-slate-800/80 architectural-grid">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-600 dark:text-electric-400 font-semibold uppercase">
            <HelpCircle className="w-4 h-4" />
            <span>Answer Center • Direct Factual Responses</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 dark:text-white leading-tight">
            Frequently Asked Questions.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Clear answers about software budgets, timelines, SaaS architecture, AI automation workflows, mobile apps, and code ownership—no fluff or hidden terms.
          </p>

          <div className="relative max-w-xl pt-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-6" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter questions (e.g. cost, SaaS, CRM, AI, mobile, timeline)..."
              className="w-full rounded-xl pl-11 pr-4 min-h-[46px] text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {filteredGroups.length === 0 ? (
            <div className="architectural-card rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No questions matched &ldquo;{query}&rdquo;. Ask Shabeer directly via contact form or our AI assistant.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="px-4 min-h-[40px] rounded-xl text-xs font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 cursor-pointer"
              >
                Show All FAQs
              </button>
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.category} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{group.category}</h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">{group.description}</p>
                  </div>
                  <Link
                    to={`/services#${group.relatedServiceSlug}`}
                    className="inline-flex items-center min-h-[38px] text-xs font-mono text-sky-600 dark:text-electric-400 hover:underline shrink-0"
                  >
                    View Related Service →
                  </Link>
                </div>

                <div className="space-y-3.5">
                  {group.items.map((item) => (
                    <article key={item.q} className="architectural-card rounded-2xl p-5 sm:p-6 space-y-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        {item.q}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.a}</p>
                    </article>
                  ))}
                </div>
              </div>
            ))
          )}

          <div className="architectural-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Still Have Specific Project Questions?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Share your goals for an honest milestone scope breakdown—never a pushy sales pitch.
              </p>
            </div>
            <Link
              to="/start-project"
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 shrink-0"
            >
              <span>Request a Project Quote</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
