import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, HelpCircle, UserCheck } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { KNOWLEDGE_ARTICLES } from '../data/knowledgeHubData';
import { buildArticleSchema, buildBreadcrumbSchema, buildFaqSchema, buildHowToSchema } from '../lib/structuredData';

export default function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const article = useMemo(() => KNOWLEDGE_ARTICLES.find((a) => a.slug === slug), [slug]);

  const schemas = useMemo(() => {
    if (!article) return undefined;
    const list: Array<Record<string, unknown>> = [
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Knowledge Hub', path: '/insights' },
        { name: article.title, path: `/insights/${article.slug}` },
      ]),
      buildArticleSchema({
        ...article,
        category: article.cluster,
        keywords: [article.targetKeyword, ...article.secondaryKeywords],
      }),
    ];
    if (article.faqs.length > 0) {
      list.push(buildFaqSchema(article.faqs));
    }
    if (article.howToSteps && article.howToSteps.length > 0) {
      list.push(buildHowToSchema(article.title, article.metaDescription, article.howToSteps));
    }
    return list;
  }, [article]);

  if (!article) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <SeoHead
          title="Guide Not Found — DevNexus Tech"
          description="The requested technical article could not be found."
          noindex
        />
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Guide Not Found</h1>
        <Link
          to="/insights"
          className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Knowledge Hub</span>
        </Link>
      </div>
    );
  }

  return (
    <article className="bg-slate-50 dark:bg-navy-950 min-h-screen">
      <SeoHead
        title={article.seoTitle}
        description={article.metaDescription}
        canonicalPath={`/insights/${article.slug}`}
        ogType="article"
        keywords={[article.targetKeyword, ...article.secondaryKeywords].join(', ')}
        structuredData={schemas}
      />

      <header className="py-14 sm:py-18 bg-white dark:bg-navy-900/40 border-b border-slate-200 dark:border-slate-800/80 architectural-grid">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <Link
            to="/insights"
            className="inline-flex items-center gap-2 text-xs font-mono text-sky-600 dark:text-electric-400 hover:underline min-h-[38px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Knowledge Hub</span>
          </Link>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-electric-400 border border-sky-500/20">
              {article.cluster}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {article.readingTime}
            </span>
            <span className="inline-flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
              By Shabeer Ahmed • Updated {article.updatedAt}
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 dark:text-white leading-tight">
            {article.title}
          </h1>

          {/* Answer-First Direct Summary Box */}
          <div className="p-5 sm:p-6 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider font-bold text-sky-700 dark:text-electric-400">
              Direct Answer Summary
            </div>
            <p className="text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed font-medium">
              {article.directAnswer}
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {article.sections.map((sec) => (
          <section key={sec.heading} className="architectural-card rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {sec.heading}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">{sec.body}</p>
            {sec.bullets && sec.bullets.length > 0 && (
              <ul className="space-y-2.5 pt-1">
                {sec.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {article.comparison && (
          <section className="architectural-card rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Side-by-Side Comparison
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono">
                    {article.comparison.headers.map((h) => (
                      <th key={h} className="py-3 pr-4 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {article.comparison.rows.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-200/70 dark:border-slate-800/70">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`py-3 pr-4 leading-relaxed ${
                            cIdx === 0
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {article.howToSteps && article.howToSteps.length > 0 && (
          <section className="architectural-card rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Step-by-Step Implementation Approach
            </h2>
            <ol className="space-y-4">
              {article.howToSteps.map((step, i) => (
                <li key={step.name} className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white">{step.name}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {article.faqs.length > 0 && (
          <section className="architectural-card rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold text-sky-600 dark:text-electric-400">
              <HelpCircle className="w-4 h-4" />
              <span>Related Questions</span>
            </div>
            <div className="space-y-4">
              {article.faqs.map((faq) => (
                <div key={faq.q} className="border-b border-slate-200 dark:border-slate-800 pb-4 last:border-b-0 last:pb-0">
                  <h3 className="font-semibold text-base text-slate-900 dark:text-white">{faq.q}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="architectural-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <div className="text-xs font-mono text-sky-600 dark:text-electric-400 uppercase font-semibold">
              Related Capability
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
              Need Help With {article.relatedServiceTitle}?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Explore technical specs or request a non-binding milestone proposal directly from Shabeer Ahmed.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to={`/services#${article.relatedServiceSlug}`}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white"
            >
              <span>Inspect Service</span>
            </Link>
            <Link
              to={`/start-project?service=${encodeURIComponent(article.relatedServiceTitle)}`}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950"
            >
              <span>Discuss Your Project</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
