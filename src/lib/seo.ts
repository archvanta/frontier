import type { MessageKey } from './i18n';
import { absoluteUrl, SITE_ORIGIN, BASE } from './paths';
import { routeTitle, composeTitle } from './pageTitle';
import type { Route } from './router';
import type { Locale } from './types';

/** What the <head> says about one FRONTIER page (see applyHead). */
export interface PageMeta {
  title: string;
  description: string;
  route: string;
  noindex: boolean;
  jsonLd: object[];
}

const DESCRIPTION: Record<Locale, string> = {
  en: 'FRONTIER: news from the frontier of technology, in English and Persian. AI, data centers and AI games from public sources, deduplicated and ranked by an open formula.',
  fa: 'فرانتیر: خبرهای مرز فناوری به فارسی و انگلیسی. هوش مصنوعی، دیتاسنتر و بازی‌های هوش مصنوعی از منابع عمومی، بدون تکرار و با فرمول رتبه‌بندی باز.',
};
const IMAGE = `${SITE_ORIGIN}${BASE}social-card.png`;

/** The route string of a page's one address (no query), or null for pages that should not be indexed. */
function indexRoute(route: Route): string | null {
  switch (route.name) {
    case 'home':
      return route.page === 1 ? '/' : null;
    case 'ai-news':
      return route.page === 1 ? '/ai-news' : null;
    case 'picks':
      return `/picks/${route.window}`;
    case 'section':
      return route.params.size ? null : `/${route.id}`;
    case 'archive':
      return '/archive';
    case 'day':
      return `/day/${route.day}`;
    case 'about':
      return '/about';
    case 'sources':
      return '/sources';
    default:
      // Stories hold only a short excerpt and a link to the source (thin, someone else's article); search, saved
      // and account pages are per reader.
      return null;
  }
}

export function pageMeta(route: Route, path: string, locale: Locale, t: (key: MessageKey) => string): PageMeta {
  const canonical = indexRoute(route);
  const title = routeTitle(route, locale, t) ?? composeTitle(locale);
  const org = {
    '@type': 'NewsMediaOrganization',
    '@id': `${SITE_ORIGIN}${BASE}#org`,
    name: 'FRONTIER',
    alternateName: 'فرانتیر',
    url: absoluteUrl('/', 'en'),
    logo: `${SITE_ORIGIN}${BASE}favicon.svg`,
    parentOrganization: { '@type': 'Organization', name: 'ARCHVANTA', url: `${SITE_ORIGIN}/` },
  };
  const jsonLd: object[] =
    route.name === 'home'
      ? [
          org,
          {
            '@type': 'WebSite',
            name: 'FRONTIER',
            url: absoluteUrl('/', locale),
            inLanguage: locale,
            publisher: { '@id': org['@id'] },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE_ORIGIN}${BASE}${locale === 'fa' ? 'fa/' : ''}explore/?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ]
      : canonical && route.name !== 'about' && route.name !== 'sources'
        ? [{ '@type': 'CollectionPage', name: title, url: absoluteUrl(canonical, locale), inLanguage: locale, isPartOf: { '@type': 'WebSite', name: 'FRONTIER', url: absoluteUrl('/', locale) }, publisher: { '@id': org['@id'] } }]
        : [];
  return {
    title,
    description: DESCRIPTION[locale],
    route: canonical ?? path,
    noindex: canonical === null,
    jsonLd: jsonLd.length ? [{ '@context': 'https://schema.org', '@graph': jsonLd }] : [],
  };
}

function tag(name: 'meta' | 'link' | 'script', key: string, attrs: Record<string, string>): HTMLElement {
  let el = document.head.querySelector<HTMLElement>(`${name}[data-head="${key}"]`);
  if (!el) {
    const legacy =
      name === 'meta' && attrs.property
        ? document.head.querySelector<HTMLElement>(`meta[property="${attrs.property}"]:not([data-head])`)
        : name === 'meta' && attrs.name
          ? document.head.querySelector<HTMLElement>(`meta[name="${attrs.name}"]:not([data-head])`)
          : name === 'link' && attrs.rel === 'canonical'
            ? document.head.querySelector<HTMLElement>('link[rel="canonical"]:not([data-head])')
            : null;
    el = legacy ?? document.createElement(name);
    el.setAttribute('data-head', key);
    if (!legacy) document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
const drop = (key: string) => document.head.querySelector(`[data-head="${key}"]`)?.remove();

/** Writes the page head. Story pages set their own title once loaded, so `keepTitle` leaves it alone. */
export function applyHead(meta: PageMeta, locale: Locale, keepTitle = false): void {
  if (!keepTitle) document.title = meta.title;
  const url = absoluteUrl(meta.route, locale);
  tag('meta', 'description', { name: 'description', content: meta.description });
  tag('link', 'canonical', { rel: 'canonical', href: url });
  if (meta.noindex) {
    tag('meta', 'robots', { name: 'robots', content: 'noindex,follow' });
    for (const k of ['alt-en', 'alt-fa', 'alt-x']) drop(k);
  } else {
    drop('robots');
    tag('link', 'alt-en', { rel: 'alternate', hreflang: 'en', href: absoluteUrl(meta.route, 'en') });
    tag('link', 'alt-fa', { rel: 'alternate', hreflang: 'fa', href: absoluteUrl(meta.route, 'fa') });
    tag('link', 'alt-x', { rel: 'alternate', hreflang: 'x-default', href: absoluteUrl(meta.route, 'en') });
  }
  if (!keepTitle) tag('meta', 'og-title', { property: 'og:title', content: meta.title });
  tag('meta', 'og-description', { property: 'og:description', content: meta.description });
  tag('meta', 'og-url', { property: 'og:url', content: url });
  tag('meta', 'og-image', { property: 'og:image', content: IMAGE });
  tag('meta', 'og-locale', { property: 'og:locale', content: locale === 'fa' ? 'fa_IR' : 'en_US' });
  if (meta.jsonLd.length) tag('script', 'jsonld', { type: 'application/ld+json' }).textContent = JSON.stringify(meta.jsonLd[0]);
  else drop('jsonld');
}
