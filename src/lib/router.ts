import { useSyncExternalStore } from 'react';
import { isDay } from './dates';
import { runTransition } from './motion';
import { BASE, getLinkLocale, pathFor, routeFromPath } from './paths';
import type { CategoryId, Locale, PickWindow, SectionId } from './types';
import { CATEGORY_IDS, SECTION_IDS } from './types';

/**
 * Routes. Since 2026-12 every page has a real address (lib/paths.ts): /frontier/picks/weekly/, Persian under
 * /frontier/fa/. Old /frontier/#/... links are moved to their address by public/theme-init.js.
 */
export type Route =
  | { name: 'home'; page: number }
  | { name: 'ai-news'; page: number }
  | { name: 'picks'; window: PickWindow }
  | { name: 'explore'; params: URLSearchParams }
  | { name: 'section'; id: SectionId; params: URLSearchParams }
  | { name: 'archive' }
  | { name: 'day'; day: string }
  | { name: 'story'; day: string; id: string }
  | { name: 'saved' }
  | { name: 'about' }
  | { name: 'sources' }
  | { name: 'signin'; create: boolean; next: string | null }
  | { name: 'welcome' }
  | { name: 'account' }
  | { name: 'for-you' }
  | { name: 'privacy' }
  | { name: 'not-found'; path: string };

const WINDOWS: readonly PickWindow[] = ['daily', 'weekly', 'monthly'];

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const [pathPart = '', query = ''] = raw.split('?', 2);
  const params = new URLSearchParams(query);
  const segs = pathPart
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  const [head, a, b] = segs;
  if (!head) {
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    return { name: 'home', page: Number.isFinite(page) && page > 0 ? page : 1 };
  }
  switch (head) {
    case 'ai-news':
      if (!a) {
        const page = Number.parseInt(params.get('page') ?? '1', 10);
        return { name: 'ai-news', page: Number.isFinite(page) && page > 0 ? page : 1 };
      }
      break;
    case 'picks':
      if (a && (WINDOWS as readonly string[]).includes(a)) return { name: 'picks', window: a as PickWindow };
      if (!a) return { name: 'picks', window: 'daily' };
      break;
    case 'explore':
      return { name: 'explore', params };
    case 'category':
      if (a && (CATEGORY_IDS as readonly string[]).includes(a)) {
        return { name: 'explore', params: new URLSearchParams({ c: a as CategoryId }) };
      }
      break;
    case 'ai-games':
    case 'data-centers':
    case 'videos':
      if (!a && (SECTION_IDS as readonly string[]).includes(head)) return { name: 'section', id: head as SectionId, params };
      break;
    case 'archive':
      return { name: 'archive' };
    case 'day':
      if (isDay(a)) return { name: 'day', day: a };
      break;
    case 'story':
      if (isDay(a) && b && /^[a-f0-9]{6,40}$/.test(b)) return { name: 'story', day: a, id: b };
      break;
    case 'saved':
      return { name: 'saved' };
    case 'about':
      return { name: 'about' };
    case 'sources':
      return { name: 'sources' };
    case 'signin':
      return { name: 'signin', create: params.get('mode') === 'create', next: params.get('next') };
    case 'welcome':
      return { name: 'welcome' };
    case 'account':
      return { name: 'account' };
    case 'for-you':
      return { name: 'for-you' };
    case 'privacy':
      return { name: 'privacy' };
  }
  return { name: 'not-found', path: pathPart };
}

/** A link to a FRONTIER page, in the language on screen: `href('/picks/weekly')` → `/frontier/picks/weekly/`. */
export function href(path: string, params?: Record<string, string | number | undefined | null>, locale: Locale = getLinkLocale()): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const q = qs.toString();
  return pathFor(`${clean}${q ? `?${q}` : ''}`, locale);
}

export function navigate(path: string, params?: Record<string, string | number | undefined | null>, replace = false) {
  go(href(path, params), replace);
}

/** The route part of an address, without the query: `#/story/d/id?x=1` or `/story/d/id?x=1` → `/story/d/id`. */
export function routePath(hash: string): string {
  return hash.replace(/^#/, '').split('?', 1)[0] || '/';
}

/*
 * The page the app renders, from the real URL (path + query; see lib/paths.ts). A change of page (not just of its
 * query, such as search text, filters or the page number) is committed inside a view transition (lib/motion.ts), so
 * the old page animates out and the new one in. Links (interceptLinks), Back, Forward and `go` all arrive here; a
 * direct load or refresh renders the URL as it is.
 */
export const NAV_EVENT = 'av:navigate';

/** Moves to a same-site address without reloading, e.g. `go('/fa/work/')`. */
export function go(url: string, replace = false) {
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.dispatchEvent(new Event(NAV_EVENT));
}

/** Paths this app renders: pages under the base always end in `/` (files never do). */
export function isAppPath(pathname: string): boolean {
  return pathname.endsWith('/') && pathname.startsWith(BASE);
}

/** Same-site page links navigate in place: real `<a href>` for crawlers, no reload for readers. */
export function interceptLinks(root: Document | HTMLElement = document): () => void {
  const onClick = (e: Event) => {
    const ev = e as MouseEvent;
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = (ev.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || !isAppPath(url.pathname)) return;
    // An in-page anchor (#section) on the same page keeps the browser's own behaviour.
    if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search) return;
    ev.preventDefault();
    if (url.pathname + url.search === window.location.pathname + window.location.search && !url.hash) return;
    go(url.pathname + url.search + url.hash);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

const here = () => window.location.pathname + window.location.search;
/** The page part of an address: route without language or query, so a language switch or a new query is not a new page. */
const pageOf = (full: string) => routeFromPath(full.split('?', 1)[0] ?? '/');

let shown: string | null = null;
/** The page a pending transition is heading to, or null. */
let pending: string | null = null;
let latest = 0;
const listeners = new Set<() => void>();

function onLocationChange() {
  const next = here();
  // Same page as a transition already on its way (e.g. a query added right after the click): it commits the latest URL.
  if (pending !== null && pageOf(next) === pending) return;
  const prev = shown ?? next;
  if (next === prev) return;
  const id = ++latest;
  const commit = () => {
    if (id !== latest) return; // overtaken by a newer navigation, which commits the final URL itself
    pending = null;
    shown = here(); // the latest, if the user navigated again meanwhile
    listeners.forEach((l) => l());
  };
  if (pending === null && pageOf(next) === pageOf(prev)) {
    commit();
    return;
  }
  pending = pageOf(next);
  runTransition(commit, 'page');
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener(NAV_EVENT, onLocationChange);
  }
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener(NAV_EVENT, onLocationChange);
    }
  };
}

function snapshot(): string {
  // While a page change waits for its transition the old page stays on screen; otherwise always the real URL.
  if (pending === null || shown === null) shown = here();
  return shown;
}

/** The address on screen (`/fa/work/x/?f=1`). Prerendered pages hydrate with the same value, so no server fallback. */
export function useLocation(): string {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * The route on screen as `#/route?query` (no language prefix), the shape `parseHash` reads. FRONTIER used hash URLs
 * until 2026-12; the app still speaks routes in that form, only the address bar changed.
 */
export function useHash(): string {
  const full = useLocation();
  const [path = '/', query] = full.split('?', 2);
  return `#${routeFromPath(path)}${query ? `?${query}` : ''}`;
}
