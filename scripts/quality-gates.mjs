#!/usr/bin/env node
/**
 * Quality gates on the built site (run after the production build + prerender):
 *   1. Built files: every page has a CSP, no inline script except JSON-LD, new-tab links carry
 *      rel="noopener", every internal href/src resolves to a file, every sitemap URL exists.
 *   2. Mobile screenshots at 360, 390 and 768 px of each budget page (artifact), failing on
 *      horizontal overflow.
 *   3. Lighthouse (mobile, simulated throttling) per page against quality-budgets.json.
 * Exits 1 when any gate fails. Usage: node scripts/quality-gates.mjs [budgets.json]
 */
import { createServer } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const budgets = JSON.parse(readFileSync(process.argv[2] ?? 'quality-budgets.json', 'utf8'));
const dist = resolve(budgets.dist);
const BASE = budgets.base;
const ORIGIN = budgets.origin; // production origin + base, e.g. https://archvanta.github.io/frontier/
const out = resolve('quality-report');
mkdirSync(join(out, 'screens'), { recursive: true });
const failures = [];
const fail = (msg) => failures.includes(msg) || failures.push(msg);
const lines = [];

// ---- 1. built files -------------------------------------------------------------------------
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(dist);
const exists = (urlPath) => {
  if (!urlPath.startsWith(BASE)) return false;
  const p = join(dist, decodeURIComponent(urlPath.slice(BASE.length)));
  return existsSync(p) && (statSync(p).isFile() || existsSync(join(p, 'index.html')));
};
const toPath = (ref, from) => {
  if (/^(?:[a-z]+:|\/\/|#)/i.test(ref)) return ref.startsWith(ORIGIN) ? new URL(ref).pathname : null;
  return new URL(ref, `http://x${from}`).pathname;
};
let pages = 0;
for (const f of files.filter((x) => x.endsWith('.html'))) {
  pages++;
  const rel = `/${relative(dist, f)}`.replace(/index\.html$/, '');
  const where = `${BASE}${rel.slice(1)}`;
  if ((budgets.ignore ?? []).some((x) => where.startsWith(x))) continue;
  const html = readFileSync(f, 'utf8');
  if (!/<meta[^>]+http-equiv="Content-Security-Policy"/i.test(html)) fail(`${where}: no Content-Security-Policy`);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1]) && m[2].trim()) fail(`${where}: inline <script>`);
  }
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    if (!/rel="[^"]*noopener/.test(m[0])) fail(`${where}: target=_blank without rel=noopener: ${m[0].slice(0, 80)}`);
  }
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const path = toPath(m[1].replace(/&amp;/g, '&'), where);
    if (path === null || (budgets.external ?? []).some((x) => path.startsWith(x))) continue;
    if (!exists(path.split('?')[0])) fail(`${where}: broken link ${m[1]}`);
  }
}
const sitemap = existsSync(join(dist, 'sitemap.xml')) ? readFileSync(join(dist, 'sitemap.xml'), 'utf8') : '';
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>|href="([^"]+)"/g)].map((m) => m[1] ?? m[2]);
if (!locs.length) fail('sitemap.xml missing or empty');
for (const u of new Set(locs)) if (!u.startsWith(ORIGIN) || !exists(new URL(u).pathname)) fail(`sitemap: ${u} has no page`);
lines.push(`Built files: ${pages} HTML pages, ${new Set(locs).size} sitemap URLs checked.`);

// ---- serve dist like GitHub Pages -------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = p.startsWith(BASE) ? join(dist, p.slice(BASE.length)) : '';
  if (f && existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (f && existsSync(f) && statSync(f).isFile()) {
    // Compressed like GitHub Pages, so Lighthouse sees real transfer sizes.
    const type = TYPES[extname(f)] ?? 'application/octet-stream';
    const gz = /text|javascript|json|svg|xml/.test(type) && /gzip/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=600', ...(gz ? { 'content-encoding': 'gzip' } : {}) });
    return res.end(gz ? gzipSync(readFileSync(f)) : readFileSync(f));
  }
  res.writeHead(404, { 'content-type': TYPES['.html'] });
  if (!existsSync(join(dist, '404.html'))) return res.end('Not found');
  res.end(readFileSync(join(dist, '404.html')));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const host = `http://127.0.0.1:${server.address().port}`;

// ---- 2. mobile screenshots ------------------------------------------------------------------
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
for (const width of [360, 390, 768]) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  for (const path of budgets.pages) {
    await page.goto(host + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) fail(`${path} @${width}px: horizontal overflow of ${over}px`);
    await page.screenshot({ path: join(out, 'screens', `${width}${path.replace(/\//g, '_') || '_'}.png`) });
  }
  await page.close();
}
const chromePath = process.env.PW_CHROMIUM_PATH || chromium.executablePath();
await browser.close();
lines.push(`Screenshots: ${budgets.pages.length} pages × 360/390/768 px in quality-report/screens.`);

// ---- 3. Lighthouse budgets ------------------------------------------------------------------
const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox'] });
lines.push('', '| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT |', '|---|---|---|---|---|---|---|---|');
const min = budgets.lighthouse;
for (const path of budgets.pages) {
  const runs = [];
  for (let i = 0; i < (budgets.runs ?? 1); i++) {
    const { lhr } = await lighthouse(host + path, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] });
    runs.push(lhr);
  }
  // Median run by performance score, to damp runner noise.
  runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score);
  const lhr = runs[Math.floor(runs.length / 2)];
  const s = Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, v.score]));
  const a = lhr.audits;
  const lcp = a['largest-contentful-paint'].numericValue;
  const cls = a['cumulative-layout-shift'].numericValue;
  lines.push(`| ${path} | ${Math.round(s.performance * 100)} | ${Math.round(s.accessibility * 100)} | ${Math.round(s['best-practices'] * 100)} | ${Math.round(s.seo * 100)} | ${(lcp / 1000).toFixed(1)} s | ${cls.toFixed(3)} | ${Math.round(a['total-blocking-time'].numericValue)} ms |`);
  for (const [k, v] of Object.entries(min)) {
    if (s[k] >= v) continue;
    const why = lhr.categories[k].auditRefs.filter((r) => r.weight > 0 && (lhr.audits[r.id].score ?? 1) < 1).map((r) => r.id);
    fail(`${path}: Lighthouse ${k} ${Math.round(s[k] * 100)} < ${Math.round(v * 100)}${why.length ? ` (${why.join(', ')})` : ''}`);
  }
  if (budgets.maxLcpMs && lcp > budgets.maxLcpMs) fail(`${path}: LCP ${Math.round(lcp)} ms > ${budgets.maxLcpMs} ms`);
  if (budgets.maxCls !== undefined && cls > budgets.maxCls) fail(`${path}: CLS ${cls.toFixed(3)} > ${budgets.maxCls}`);
}
await chrome.kill();
server.close();

lines.push('', failures.length ? `**${failures.length} gate failure(s):**` : '**All quality gates pass.**', ...failures.map((f) => `- ${f}`));
const report = lines.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Quality gates\n\n${report}\n`);
process.exit(failures.length ? 1 : 0);
