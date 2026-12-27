export type ConversionEventName =
  | 'whatsapp_click'
  | 'email_click'
  | 'contact_form_submit'
  | 'project_brief_submit'
  | 'cta_click'
  | 'service_inquiry_click'
  | 'consultation_request';

const EVENT_LOG_KEY = 'devnexus_conversion_diagnostics';

export interface DiagnosticEvent {
  event: ConversionEventName;
  label: string;
  path: string;
  timestamp: string;
  consentedTelemetrySent: boolean;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

export function hasAnalyticsConsent(): boolean {
  try {
    return localStorage.getItem('devnexus_analytics_consent') === 'accepted';
  } catch {
    return false;
  }
}

/**
 * Fires GA4 / GTM conversion events strictly when analytics consent has been granted,
 * and records non-PII diagnostic event counts locally for admin inspection.
 */
export function trackConversionEvent(event: ConversionEventName, label: string): void {
  const consented = hasAnalyticsConsent();
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';

  if (consented && typeof window !== 'undefined') {
    if (typeof window.gtag === 'function') {
      window.gtag('event', event, {
        event_category: 'conversion',
        event_label: label,
        page_path: path,
      });
    }
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({
        event,
        event_category: 'conversion',
        event_label: label,
        page_path: path,
      });
    }
  }

  try {
    const raw = localStorage.getItem(EVENT_LOG_KEY);
    const existing: DiagnosticEvent[] = raw ? JSON.parse(raw) : [];
    const next = [
      {
        event,
        label,
        path,
        timestamp: new Date().toISOString(),
        consentedTelemetrySent: consented,
      },
      ...existing,
    ].slice(0, 60);
    localStorage.setItem(EVENT_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getConversionDiagnostics(): DiagnosticEvent[] {
  try {
    const raw = localStorage.getItem(EVENT_LOG_KEY);
    return raw ? (JSON.parse(raw) as DiagnosticEvent[]) : [];
  } catch {
    return [];
  }
}
