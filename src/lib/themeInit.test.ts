import { describe, expect, it, vi } from 'vitest';
import script from '../../public/theme-init.js?raw';

function run(url: string, opts: { stored?: string; lang?: string } = {}) {
  const u = new URL(url, 'https://archvanta.github.io');
  const replace = vi.fn();
  const root = { setAttribute: vi.fn(), lang: '', dir: '' };
  const w = {
    location: { pathname: u.pathname, search: u.search, hash: u.hash, replace },
    localStorage: { getItem: (k: string) => (k === 'signal-ai:locale' ? (opts.stored ?? null) : null) },
    navigator: { language: opts.lang ?? 'en-US' },
    document: { documentElement: root },
  };
  new Function('window', script)(w);
  return { to: replace.mock.calls[0]?.[0] as string | undefined, root };
}

describe('old FRONTIER hash addresses', () => {
  for (const [from, to] of <[string, string][]>[
    ['/frontier/#/', '/frontier/'],
    ['/frontier/#/picks/weekly', '/frontier/picks/weekly/'],
    ['/frontier/#/story/2026-10-28/abcdef0123', '/frontier/story/2026-10-28/abcdef0123/'],
    ['/frontier/#/explore?q=OpenAI', '/frontier/explore/?q=OpenAI'],
    ['/frontier/#/ai-games?e=openai', '/frontier/ai-games/?e=openai'],
    ['/frontier/#/frontier/archive', '/frontier/archive/'],
    ['/frontier/fa/#/archive', '/frontier/fa/archive/'],
  ])
    it(`${from} → ${to}`, () => expect(run(from).to).toBe(to));
  it('keeps a Persian reader in Persian', () => expect(run('/frontier/#/sources', { stored: 'fa' }).to).toBe('/frontier/fa/sources/'));
});

describe('language', () => {
  it('stays on real addresses and sets lang/dir', () => {
    expect(run('/frontier/archive/').to).toBeUndefined();
    expect(run('/frontier/fa/archive/').root).toMatchObject({ lang: 'fa', dir: 'rtl' });
  });
  it('sends a reader who chose Persian to the Persian page', () => {
    expect(run('/frontier/about/', { stored: 'fa' }).to).toBe('/frontier/fa/about/');
    expect(run('/frontier/about/', { lang: 'fa-IR', stored: 'en' }).to).toBeUndefined();
  });
});
