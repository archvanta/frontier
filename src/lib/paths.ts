import type { Locale } from './types';

/**
 * Real, crawlable URLs under the site base (`/frontier/`). English at `/frontier/...`, Persian at `/frontier/fa/...`,
 * every page ends in `/`. Inside the app a page is addressed by its *route*: the path after the base and language,
 * without the trailing slash, plus the query, e.g. `/picks/weekly` or `/explore?q=claude`.
 */
export const SITE_ORIGIN = 'https://archvanta.github.io';
export const BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

const strip = (pathname: string) => (pathname.startsWith(BASE) ? pathname.slice(BASE.length - 1) : pathname);

export function localeFromPath(pathname: string): Locale {
  return /^\/fa(\/|$)/.test(strip(pathname)) ? 'fa' : 'en';
}

/** `/frontier/fa/picks/weekly/` → `/picks/weekly`; `/frontier/` → `/`. */
export function routeFromPath(pathname: string): string {
  const rest = strip(pathname).replace(/^\/fa(?=\/|$)/, '').replace(/\/+$/, '');
  return rest || '/';
}

export function routeFromLocation(loc: { pathname: string; search: string }): string {
  return routeFromPath(loc.pathname) + (loc.search && loc.search !== '?' ? loc.search : '');
}

/** `('/picks/weekly?x=1', 'fa')` → `/frontier/fa/picks/weekly/?x=1`. */
export function pathFor(route: string, locale: Locale): string {
  const [path = '/', query = ''] = route.split('?', 2);
  const clean = path.replace(/^\/+|\/+$/g, '');
  return `${BASE}${locale === 'fa' ? 'fa/' : ''}${clean ? `${clean}/` : ''}${query ? `?${query}` : ''}`;
}

export function absoluteUrl(route: string, locale: Locale): string {
  return SITE_ORIGIN + pathFor(route.split('?', 1)[0] ?? '/', locale);
}

/** The language links are written in; set by I18nProvider while it renders. */
let linkLocale: Locale = 'en';
export const setLinkLocale = (l: Locale) => {
  linkLocale = l;
};
export const getLinkLocale = (): Locale => linkLocale;
