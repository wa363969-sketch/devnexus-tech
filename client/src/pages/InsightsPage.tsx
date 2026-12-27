import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock, HelpCircle, Tag } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { KNOWLEDGE_ARTICLES } from '../data/knowledgeHubData';
import { buildBreadcrumbSchema } from '../lib/structuredData';

export default function InsightsPage() {
  const [selectedCluster, setSelectedCluster] = useState('All');

  const clusters = useMemo(
    () => ['All', ...Array.from(new Set(KNOWLEDGE_ARTICLES.map((a) => a.cluster)))],
    []
  );

  const visibleArticles = useMemo(
    () =>
      selectedCluster === 'All'
        ? KNOWLEDGE_ARTICLES
        : KNOWLEDGE_ARTICLES.filter((a) => a.cluster === selectedCluster),
    [selectedCluster]
  );

  const schemas = useMemo(
    () => [
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Knowledge Hub & Guides', path: '/insights' },
      ]),
    ],
    []
  );

  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-screen">
      <SeoHead
        title="Software Engineering Knowledge Hub & Guides — DevNexus Tech"
        description="Explore answer-first technical guides, SaaS MVP blueprints, AI automation tutorials, CRM vs ERP comparisons, and mobile app architecture advice from DevNexus Tech."
        canonicalPath="/insights"
        keywords="Software Development Guides, SaaS MVP Architecture, AI Automation Tutorials, Custom Software vs SaaS, CRM vs ERP"
        structuredData={schemas}
      />

      <section className="py-16 sm:py-20 bg-white dark:bg-navy-900/40 border-b border-slate-200 dark:border-slate-800/80 architectural-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-600 dark:text-electric-400 font-semibold uppercase">
            <BookOpen className="w-4 h-4" />
            <span>Knowledge Center • Answer-First Technical Resources</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 dark:text-white max-w-4xl leading-tight">
            Engineering Guides, Comparisons &amp; Architecture Answers.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            Clear, practical explanations written for founders, CTOs, and business owners evaluating websites, SaaS MVPs, custom software, ERP/CRM systems, and AI workflow automation.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/faq"
              className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs font-mono font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Jump to Question &amp; FAQ Hub</span>
            </Link>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs font-mono font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <span>Inspect Services</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap gap-2">
            {clusters.map((cluster) => (
              <button
                key={cluster}
                type="button"
                onClick={() => setSelectedCluster(cluster)}
                className={`px-3.5 min-h-[40px] rounded-xl text-xs font-mono font-semibold cursor-pointer transition-colors ${
                  selectedCluster === cluster
                    ? 'bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950'
                    : 'bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cluster}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleArticles.map((article) => (
              <article
                key={article.slug}
                className="architectural-card rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 text-sky-600 dark:text-electric-400 font-semibold">
                      <Tag className="w-3 h-3" />
                      {article.cluster}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {article.readingTime}
                    </span>
                  </div>

                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white leading-snug">
                    <Link
                      to={`/insights/${article.slug}`}
                      className="hover:text-sky-600 dark:hover:text-electric-400 transition-colors"
                    >
                      {article.title}
                    </Link>
                  </h2>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-900 dark:text-white block mb-1">Direct Summary:</strong>
                    {article.directAnswer}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    Updated {article.updatedAt}
                  </span>
                  <Link
                    to={`/insights/${article.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-electric-400 hover:underline min-h-[38px]"
                  >
                    <span>Read Guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
