import React, { useMemo, useState } from 'react';
import { Globe2, Plus, Trash2, Activity, AlertCircle } from 'lucide-react';
import { getConversionDiagnostics, type DiagnosticEvent } from '../../lib/analytics';

export interface GeoCheckEntry {
  id: string;
  query: string;
  platform: 'ChatGPT' | 'Google Gemini' | 'Perplexity AI' | 'Microsoft Copilot' | 'Google AI Overviews';
  dateTested: string;
  mentioned: boolean;
  citationProvided: boolean;
  competitorsNoted: string;
  notes: string;
}

const GEO_LOG_KEY = 'devnexus_manual_geo_checks';

function loadChecks(): GeoCheckEntry[] {
  try {
    const raw = localStorage.getItem(GEO_LOG_KEY);
    return raw ? (JSON.parse(raw) as GeoCheckEntry[]) : [];
  } catch {
    return [];
  }
}

function saveChecks(entries: GeoCheckEntry[]): void {
  try {
    localStorage.setItem(GEO_LOG_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage limits
  }
}

export default function AdminGeoMonitorTab() {
  const [checks, setChecks] = useState<GeoCheckEntry[]>(loadChecks);
  const [conversions, setConversions] = useState<DiagnosticEvent[]>(getConversionDiagnostics);
  const [form, setForm] = useState(() => ({
    query: '',
    platform: 'ChatGPT' as GeoCheckEntry['platform'],
    dateTested: new Date().toISOString().slice(0, 10),
    mentioned: false,
    citationProvided: false,
    competitorsNoted: '',
    notes: '',
  }));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.query.trim()) return;
    const next: GeoCheckEntry[] = [
      {
        id: `geo-${Date.now()}`,
        query: form.query.trim(),
        platform: form.platform,
        dateTested: form.dateTested,
        mentioned: form.mentioned,
        citationProvided: form.citationProvided,
        competitorsNoted: form.competitorsNoted.trim(),
        notes: form.notes.trim(),
      },
      ...checks,
    ];
    setChecks(next);
    saveChecks(next);
    setForm((prev) => ({ ...prev, query: '', competitorsNoted: '', notes: '' }));
  };

  const handleDelete = (id: string) => {
    const next = checks.filter((c) => c.id !== id);
    setChecks(next);
    saveChecks(next);
  };

  const summary = useMemo(() => {
    const total = checks.length;
    const mentionedCount = checks.filter((c) => c.mentioned).length;
    const citedCount = checks.filter((c) => c.citationProvided).length;
    return { total, mentionedCount, citedCount };
  }, [checks]);

  return (
    <div className="space-y-8">
      <div className="architectural-card rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-sky-600 dark:text-electric-400" />
              <span>GEO &amp; AEO Visibility Monitor (Manual Observation Log)</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Record manual verification tests across ChatGPT, Gemini, Perplexity, and Copilot. Zero fabricated API traffic or ranking claims.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConversions(getConversionDiagnostics())}
            className="px-3.5 min-h-[38px] rounded-xl text-xs font-mono border border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            Refresh Browser Diagnostics
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Measurement Honesty Notice: AI search impressions, referrals, and Search Console clicks cannot be fabricated client-side. Connect Google Search Console and GA4 (after visitor consent) for external search telemetry.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-mono text-slate-500">Logged Manual Queries</div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">{summary.total}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-mono text-slate-500">DevNexus Mentioned</div>
            <div className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{summary.mentionedCount}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-mono text-slate-500">Website Citation Shown</div>
            <div className="font-display text-2xl font-bold text-sky-600 dark:text-electric-400 mt-1">{summary.citedCount}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAdd} className="lg:col-span-5 architectural-card rounded-2xl p-6 space-y-3 h-fit">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Log Manual AI Search Check</h3>
          <input
            type="text"
            required
            placeholder="Exact query tested (e.g. Custom SaaS developer MVP)"
            value={form.query}
            onChange={(e) => setForm({ ...form, query: e.target.value })}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value as GeoCheckEntry['platform'] })}
              className="w-full rounded-xl px-3 py-2.5 text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700"
            >
              <option>ChatGPT</option>
              <option>Google Gemini</option>
              <option>Perplexity AI</option>
              <option>Microsoft Copilot</option>
              <option>Google AI Overviews</option>
            </select>
            <input
              type="date"
              value={form.dateTested}
              onChange={(e) => setForm({ ...form, dateTested: e.target.value })}
              className="w-full rounded-xl px-3 py-2.5 text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-mono pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.mentioned}
                onChange={(e) => setForm({ ...form, mentioned: e.target.checked })}
              />
              <span>Brand Mentioned</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.citationProvided}
                onChange={(e) => setForm({ ...form, citationProvided: e.target.checked })}
              />
              <span>Website Cited</span>
            </label>
          </div>
          <input
            type="text"
            placeholder="Competitors / sources cited"
            value={form.competitorsNoted}
            onChange={(e) => setForm({ ...form, competitorsNoted: e.target.value })}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700"
          />
          <textarea
            rows={2}
            placeholder="Observation notes / gap identified..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full rounded-xl p-3 text-sm bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl font-semibold text-xs bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Check Result</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          <div className="architectural-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Recorded GEO Audit Entries</h3>
            {checks.length === 0 ? (
              <p className="text-xs font-mono text-slate-500">
                No manual AI search checks logged yet. Use the form on the left to record baseline observations.
              </p>
            ) : (
              <div className="space-y-3">
                {checks.map((item) => (
                  <div key={item.id} className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{item.query}</div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="text-rose-500 hover:text-rose-400 p-1 cursor-pointer"
                        aria-label="Delete check"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                      <span className="text-sky-600 dark:text-electric-400">{item.platform}</span>
                      <span>• {item.dateTested}</span>
                      <span className={item.mentioned ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                        • Mentioned: {item.mentioned ? 'Yes' : 'No'}
                      </span>
                      <span className={item.citationProvided ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                        • Cited: {item.citationProvided ? 'Yes' : 'No'}
                      </span>
                    </div>
                    {item.competitorsNoted && (
                      <div className="text-xs text-slate-500">Competitors noted: {item.competitorsNoted}</div>
                    )}
                    {item.notes && <div className="text-xs text-slate-600 dark:text-slate-300">{item.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="architectural-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-600 dark:text-electric-400" />
              <span>Local Session Conversion Action Log</span>
            </h3>
            {conversions.length === 0 ? (
              <p className="text-xs font-mono text-slate-500">
                No tracked CTA, WhatsApp, Email, or Contact Form clicks recorded in this browser yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Label</th>
                      <th className="py-2 pr-3">Path</th>
                      <th className="py-2">GA4 Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conversions.slice(0, 15).map((ev, i) => (
                      <tr key={i} className="border-b border-slate-200/60 dark:border-slate-800/60">
                        <td className="py-2 pr-3 text-sky-600 dark:text-electric-400">{ev.event}</td>
                        <td className="py-2 pr-3">{ev.label}</td>
                        <td className="py-2 pr-3">{ev.path}</td>
                        <td className="py-2">{ev.consentedTelemetrySent ? 'Yes' : 'Consent Pending'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
