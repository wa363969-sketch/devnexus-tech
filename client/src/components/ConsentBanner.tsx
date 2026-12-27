import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';

const CONSENT_KEY = 'devnexus_analytics_consent';

function injectConsentGatedScripts(config: {
  ga4Id?: string | null;
  gtmId?: string | null;
  metaPixelId?: string | null;
}) {
  if (config.ga4Id && !document.getElementById('dnx-ga4-script')) {
    const s = document.createElement('script');
    s.id = 'dnx-ga4-script';
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.ga4Id)}`;
    document.head.appendChild(s);

    const inline = document.createElement('script');
    inline.innerHTML = `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${config.ga4Id}', { anonymize_ip: true });`;
    document.head.appendChild(inline);
  }

  if (config.gtmId && !document.getElementById('dnx-gtm-script')) {
    const gtm = document.createElement('script');
    gtm.id = 'dnx-gtm-script';
    gtm.innerHTML = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${config.gtmId}');`;
    document.head.appendChild(gtm);
  }
}

export default function ConsentBanner({
  ga4Id,
  gtmId,
  metaPixelId,
}: {
  ga4Id?: string | null;
  gtmId?: string | null;
  metaPixelId?: string | null;
}) {
  const [choice, setChoice] = useState<'accepted' | 'declined' | null>(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (saved === 'accepted' || saved === 'declined') return saved;
    } catch {
      // ignore
    }
    return null;
  });

  const resolvedGa4 = ga4Id || import.meta.env.VITE_GA4_MEASUREMENT_ID || null;
  const resolvedGtm = gtmId || import.meta.env.VITE_GTM_CONTAINER_ID || null;
  const resolvedPixel = metaPixelId || import.meta.env.VITE_META_PIXEL_ID || null;

  useEffect(() => {
    if (choice === 'accepted' && (resolvedGa4 || resolvedGtm || resolvedPixel)) {
      injectConsentGatedScripts({ ga4Id: resolvedGa4, gtmId: resolvedGtm, metaPixelId: resolvedPixel });
    }
  }, [choice, resolvedGa4, resolvedGtm, resolvedPixel]);

  if (choice !== null) return null;

  const handleDecision = (value: 'accepted' | 'declined') => {
    setChoice(value);
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Privacy and analytics preferences"
      className="fixed bottom-3 left-3 right-20 sm:left-6 sm:right-24 sm:max-w-3xl z-40 bg-white/95 dark:bg-navy-900/95 backdrop-blur-xl rounded-2xl px-3.5 py-2.5 shadow-2xl border border-slate-200 dark:border-slate-700"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-electric-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <p className="text-[11px] sm:text-xs leading-snug text-slate-600 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-white">Privacy &amp; Analytics:</strong>{' '}
            Essential cookies support auth &amp; theme. Analytics load only with consent.{' '}
            <Link to="/legal/privacy" className="text-sky-600 dark:text-electric-400 underline whitespace-nowrap">
              Privacy Policy
            </Link>
          </p>
        </div>
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleDecision('declined')}
            className="px-3 min-h-[34px] rounded-lg text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => handleDecision('accepted')}
            className="px-3 min-h-[34px] rounded-lg text-[11px] sm:text-xs font-semibold bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Accept Analytics
          </button>
          <button
            type="button"
            onClick={() => handleDecision('declined')}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg cursor-pointer shrink-0"
            aria-label="Close privacy banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
