import { useEffect } from 'react';
import { formatDay } from './dates';
import type { MessageKey } from './i18n';
import { categoryLabel, sectionLabel } from './i18n';
import type { Route } from './router';
import type { CategoryId, Locale } from './types';
import { CATEGORY_IDS } from './types';

export const SITE_NAME = 'FRONTIER';
const SITE_NAME_FA = 'فرانتیر';

/** "Page · FRONTIER" in the reader's language; the bare site name when the page has no label of its own. */
export function composeTitle(locale: Locale, page?: string | null): string {
  const site = locale === 'fa' ? SITE_NAME_FA : SITE_NAME;
  const clean = page?.trim();
  return clean ? `${clean} · ${site}` : site;
}

/**
 * Tab title for a route. Story pages return null: they set their own title once the
 * story (and its headline) has loaded.
 */
export function routeTitle(route: Route, locale: Locale, t: (key: MessageKey) => string): string | null {
  switch (route.name) {
    case 'home':
      return composeTitle(locale);
    case 'ai-news':
      return composeTitle(locale, t('intro_link_news'));
    case 'picks':
      return composeTitle(locale, t(`picks_${route.window}` as MessageKey));
    case 'explore': {
      const c = route.params.get('c');
      if (c && (CATEGORY_IDS as readonly string[]).includes(c)) return composeTitle(locale, categoryLabel(locale, c as CategoryId));
      return composeTitle(locale, t('nav_explore'));
    }
    case 'section':
      return composeTitle(locale, sectionLabel(t, route.id));
    case 'archive':
      return composeTitle(locale, t('nav_archive'));
    case 'day':
      return composeTitle(locale, formatDay(route.day, locale));
    case 'story':
      return null;
    case 'saved':
      return composeTitle(locale, t('nav_saved'));
    case 'about':
      return composeTitle(locale, t('nav_about'));
    case 'sources':
      return composeTitle(locale, t('nav_sources'));
    case 'not-found':
      return composeTitle(locale, t('not_found'));
    default:
      return composeTitle(locale);
  }
}

/** Sets `document.title` while the calling page is shown. `null` leaves the title alone. */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
