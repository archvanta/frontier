#!/usr/bin/env node
/**
 * Give every FRONTIER index page its own HTML file with its own head, so each real address is crawlable:
 * title, description, canonical, hreflang (en, fa, x-default), Open Graph, robots and JSON-LD.
 *
 *   node scripts/prerender.mjs [dist]
 *
 * Serves the build, opens each page in headless Chromium (the Playwright the tests use), lets the app write its head
 * (src/lib/seo.ts), and saves dist/<path>/index.html with that head. The page body stays the app shell: the news
 * changes every run, so the app renders it from the data files as before. Pages are found by following the site's
 * own links from /frontier/ and /frontier/fa/. Story pages are not written (short excerpts of other publishers'
 * articles, noindex); they open from 404.html, the app shell. Also writes sitemap.xml.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const dist = resolve(process.argv[2] ?? 'dist');
const BASE = (process.env.SIGNAL_BASE || '/frontier/').replace(/\/*$/, '/');
const ORIGIN = 'https://archvanta.github.io';
const template = readFileSync(join(dist, 'index.html'), 'utf8');
if (template.includes('data-prerendered')) {
  console.error(`${dist}/index.html is already prerendered: run this once, on a fresh build.`);
  process.exit(1);
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  const file = join(dist, path.startsWith(BASE) ? path.slice(BASE.length) : path);
  if (!path.endsWith('/') && file.startsWith(dist) && existsSync(file) && statSync(file).isFile()) {
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
    return;
  }
  res.writeHead(200, { 'content-type': TYPES['.html'] });
  res.end(template);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US', reducedMotion: 'reduce' });
await context.addInitScript(() => localStorage.clear());
await context.route(/\.(webp|png|jpe?g|avif|gif|woff2?|mp4|webm)(\?|$)/i, (route) => route.abort());
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
const page = await context.newPage();

const isPage = (p) => p.startsWith(BASE) && p.endsWith('/') && !/\/story\//.test(p);
const queue = [BASE, `${BASE}fa/`];
const seen = new Set(queue);
const pages = [];
while (queue.length) {
  const path = queue.shift();
  await page.goto(origin + path, { waitUntil: 'networkidle' });
  await page.locator('link[data-head="canonical"]').waitFor({ state: 'attached', timeout: 15000 });
  const snap = await page.evaluate(() => ({
    at: location.pathname,
    head: [...document.head.querySelectorAll('[data-head]')].map((e) => e.outerHTML),
    title: document.title,
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    noindex: !!document.head.querySelector('meta[name="robots"][content*="noindex"]'),
    links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
  }));
  if (snap.at !== path) continue;
  for (const href of snap.links) {
    const u = new URL(href);
    if (u.origin !== origin || !isPage(u.pathname) || seen.has(u.pathname)) continue;
    seen.add(u.pathname);
    queue.push(u.pathname);
  }
  if (!snap.noindex) pages.push({ path, ...snap });
}
await browser.close();
server.close();

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const shell = template
  .replace(/<meta\s+name="description"[^>]*>\s*/s, '')
  .replace(/<link\s+rel="canonical"[^>]*>\s*/s, '')
  .replace(/<meta\s+property="og:(title|description|url|image|locale)"[^>]*>\s*/gs, '')
  .replace(/<script type="application\/ld\+json">.*?<\/script>\s*/s, '');
for (const p of pages) {
  const html = shell
    .replace(/<html[^>]*>/, (m) => m.replace(/\slang="[^"]*"/, ` lang="${p.lang}"`).replace(/\sdir="[^"]*"/, ` dir="${p.dir}"`))
    .replace(/<title>.*?<\/title>/s, `<title>${esc(p.title)}</title>`)
    .replace('</head>', `    ${p.head.join('\n    ')}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root" data-prerendered="${p.path}"></div>`);
  const dir = join(dist, p.path.slice(BASE.length));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}
// Story pages and anything else: the app shell (GitHub Pages serves it with status 404).
writeFileSync(join(dist, '404.html'), template);

const today = new Date().toISOString().slice(0, 10);
const urls = pages.map((p) => {
  const en = p.path.replace(`${BASE}fa/`, BASE);
  const fa = en.replace(BASE, `${BASE}fa/`);
  const alt = pages.some((x) => x.path === en) && pages.some((x) => x.path === fa);
  return [
    '  <url>',
    `    <loc>${ORIGIN}${p.path}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    ...(alt ? [['en', en], ['fa', fa], ['x-default', en]].map(([l, h]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${ORIGIN}${h}"/>`) : []),
    '  </url>',
  ].join('\n');
});
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
);
console.log(`Wrote ${pages.length} pages with their own head, 404.html and sitemap.xml into ${dist}.`);
