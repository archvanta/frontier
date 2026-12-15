import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { AccountToast } from './components/account/AccountToast';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SiteIntro } from './components/SiteIntro';
import { EmptyState, Loading } from './components/States';
import { AccountProvider } from './lib/account/AccountProvider';
import type { AccountConfig } from './lib/account/config';
import type { AccountBackend } from './lib/account/types';
import { createDataSource, type DataSource } from './lib/data';
import { DataProvider } from './lib/dataContext';
import { focusSection } from './lib/focus';
import { useAsync } from './lib/hooks';
import { useI18n } from './lib/i18n';
import { routeTitle, useDocumentTitle } from './lib/pageTitle';
import { href, interceptLinks, parseHash, routePath, useHash, type Route } from './lib/router';
import { applyHead, pageMeta } from './lib/seo';
import { HomePage } from './pages/HomePage';

// Every page but Home is its own chunk, so the first visit downloads only what Home needs.
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const AccountPage = lazy(() => import('./pages/account/AccountPage').then((m) => ({ default: m.AccountPage })));
const ForYouPage = lazy(() => import('./pages/account/ForYouPage').then((m) => ({ default: m.ForYouPage })));
const OnboardingPage = lazy(() => import('./pages/account/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const PrivacyPage = lazy(() => import('./pages/account/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const SignInPage = lazy(() => import('./pages/account/SignInPage').then((m) => ({ default: m.SignInPage })));
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })));
const PicksPage = lazy(() => import('./pages/PicksPage').then((m) => ({ default: m.PicksPage })));
const SavedPage = lazy(() => import('./pages/SavedPage').then((m) => ({ default: m.SavedPage })));
const SectionPage = lazy(() => import('./pages/SectionPage').then((m) => ({ default: m.SectionPage })));
const SourcesPage = lazy(() => import('./pages/SourcesPage').then((m) => ({ default: m.SourcesPage })));
const StoryPage = lazy(() => import('./pages/StoryPage').then((m) => ({ default: m.StoryPage })));
const ArchivePage = lazy(() => import('./pages/ArchivePage').then((m) => ({ default: m.ArchivePage })));
const DayPage = lazy(() => import('./pages/ArchivePage').then((m) => ({ default: m.DayPage })));

function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function Page({ route, now, meta, heroSlot }: { route: Route; now: Date; meta: import('./lib/types').Meta | null; heroSlot: HTMLElement | null }) {
  const { t } = useI18n();
  switch (route.name) {
    case 'home':
      return <HomePage page={route.page} meta={meta} now={now} heroSlot={heroSlot} />;
    case 'ai-news':
      return <HomePage variant="ai-news" page={route.page} meta={meta} now={now} heroSlot={heroSlot} />;
    case 'picks':
      return <PicksPage window={route.window} />;
    case 'explore':
      return <ExplorePage params={route.params} />;
    case 'section':
      return <SectionPage id={route.id} params={route.params} />;
    case 'archive':
      return <ArchivePage />;
    case 'day':
      return <DayPage day={route.day} />;
    case 'story':
      return <StoryPage day={route.day} id={route.id} />;
    case 'saved':
      return <SavedPage />;
    case 'about':
      return <AboutPage />;
    case 'sources':
      return <SourcesPage />;
    case 'signin':
      return <SignInPage create={route.create} next={route.next} />;
    case 'welcome':
      return <OnboardingPage />;
    case 'account':
      return <AccountPage />;
    case 'for-you':
      return <ForYouPage now={now} />;
    case 'privacy':
      return <PrivacyPage />;
    default:
      return (
        <div className="page container-narrow">
          <h1 className="page-title">{t('not_found')}</h1>
          <EmptyState title={t('not_found')}>
            <a className="btn" href={href('/')}>
              {t('go_home')}
            </a>
          </EmptyState>
        </div>
      );
  }
}

export function App({ source, account }: { source?: DataSource; account?: { config?: AccountConfig; backend?: AccountBackend } }) {
  const data = useMemo(() => source ?? createDataSource(), [source]);
  const { t, locale } = useI18n();
  const hash = useHash();
  const route = useMemo(() => parseHash(hash), [hash]);
  useDocumentTitle(routeTitle(route, locale, t));
  // Same-site page links navigate in place; the head (canonical, hreflang, robots, JSON-LD) follows the page.
  useEffect(() => interceptLinks(), []);
  useEffect(() => applyHead(pageMeta(route, routePath(hash), locale, t), locale, route.name === 'story'), [route, hash, locale, t]);
  const now = useNow();
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null);
  const meta = useAsync(() => data.meta(), [data]);

  // Layout effect: inside a page transition the scroll must be reset before the browser captures the new page.
  useLayoutEffect(() => {
    if (route.name !== 'home' || route.page !== 1) window.scrollTo({ top: 0 });
  }, [route]);

  return (
    <DataProvider source={data}>
      <AccountProvider config={account?.config} backend={account?.backend}>
      <button type="button" className="skip-link" onClick={() => focusSection('main')}>
        {t('skipToContent')}
      </button>
      {data.mode === 'mock' && (
        <p className="mock-banner" role="note">
          {t('mock_banner')}
        </p>
      )}
      <Header route={route} updatedAt={meta.status === 'ready' ? (meta.data?.dataUpdatedAt ?? null) : null} />
      <main id="main">
        {/* Edge-to-edge slot for the homepage hero, which lives outside the width-limited column. */}
        <div ref={setHeroSlot} className="hero-slot" />
        {/* Keyed by page: without view transitions the new page plays a short CSS entrance instead (styles/motion.css). */}
        <div key={routePath(hash)} className="container site-main route-view">
          <Suspense fallback={<Loading rows={2} />}>
            <Page route={route} now={now} meta={meta.status === 'ready' ? meta.data : null} heroSlot={heroSlot} />
          </Suspense>
        </div>
      </main>
      <Footer meta={meta.status === 'ready' ? meta.data : null} />
      <AccountToast />
      <SiteIntro />
      </AccountProvider>
    </DataProvider>
  );
}
