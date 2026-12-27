import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_URL } from '../lib/structuredData';

interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
  keywords?: string;
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function SeoHead({
  title,
  description,
  canonicalPath,
  noindex = false,
  ogType = 'website',
  keywords,
  structuredData,
}: SeoHeadProps) {
  const location = useLocation();
  const resolvedPath = canonicalPath ?? (location.pathname === '/' ? '/' : location.pathname);
  const canonicalUrl = `${SITE_URL}${resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`}`;

  useEffect(() => {
    document.title = title;

    upsertMetaTag('name', 'title', title);
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    if (keywords) {
      upsertMetaTag('name', 'keywords', keywords);
    }

    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('property', 'og:description', description);

    upsertMetaTag('name', 'twitter:url', canonicalUrl);
    upsertMetaTag('name', 'twitter:title', title);
    upsertMetaTag('name', 'twitter:description', description);

    // Update or create <link rel="canonical">
    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    // Remove previous route-injected JSON-LD blocks cleanly
    document.head
      .querySelectorAll('script[data-dnx-route-schema="true"]')
      .forEach((node) => node.remove());

    if (structuredData) {
      const blocks = Array.isArray(structuredData) ? structuredData : [structuredData];
      blocks.forEach((block) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-dnx-route-schema', 'true');
        script.textContent = JSON.stringify(block);
        document.head.appendChild(script);
      });
    }

    return () => {
      document.head
        .querySelectorAll('script[data-dnx-route-schema="true"]')
        .forEach((node) => node.remove());
    };
  }, [title, description, canonicalUrl, noindex, ogType, keywords, structuredData]);

  return null;
}
