export const SITE_URL = 'https://devnexus-tech.vercel.app';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http') ? item.path : `${SITE_URL}${item.path}`,
    })),
  };
}

export function buildFaqSchema(items: Array<{ q: string; a: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function buildServiceSchema(svc: {
  slug: string;
  title: string;
  short_desc: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${SITE_URL}/services#${svc.slug}`,
    name: svc.title,
    description: svc.short_desc,
    serviceType: svc.title,
    url: `${SITE_URL}/services#${svc.slug}`,
    provider: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'DevNexus Tech',
      url: SITE_URL,
    },
    areaServed: ['United States', 'United Kingdom', 'Canada', 'Europe', 'Pakistan', 'Worldwide'],
  };
}

export function buildArticleSchema(article: {
  slug: string;
  seoTitle: string;
  metaDescription: string;
  publishedAt: string;
  updatedAt?: string;
  category: string;
  keywords: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/insights/${article.slug}`,
    },
    headline: article.seoTitle,
    description: article.metaDescription,
    image: `${SITE_URL}/og-image.svg`,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    articleSection: article.category,
    keywords: article.keywords.join(', '),
    author: {
      '@type': 'Person',
      name: 'Shabeer Ahmed',
      url: `${SITE_URL}/about`,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'DevNexus Tech',
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/favicon.svg`,
      },
    },
  };
}

export function buildHowToSchema(title: string, description: string, steps: Array<{ name: string; text: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: title,
    description,
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}
