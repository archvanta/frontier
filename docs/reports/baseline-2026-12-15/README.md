# Baseline audit — 2026-12-15 (main @ f60123e)

Phase 0 of the upgrade plan. Nothing in the site changed; this folder only records where we start.

## Gate
- `npm ci && npm run check`: green (typecheck, lint, 167 unit tests in 25 files, build). The build warns that the main chunk is over 400 kB (435 kB, 134 kB gzip).

## Lighthouse 12, `vite preview` (local, simulated throttling, real `public/data`)
`lighthouse-preview.json` holds scores, metrics and every audit under 0.9. Persian runs use Chrome `--lang=fa`.

| run | Perf | A11y | BP | SEO | LCP | CLS | TBT | KiB |
|---|---|---|---|---|---|---|---|---|
| en mobile | 71 | 100 | 96 | 100 | 3.5 s | 0.270 | 250 ms | 1011 |
| en desktop | 99 | 100 | 96 | 100 | 0.8 s | 0.002 | 3 ms | 1083 |
| fa mobile | 66 | 100 | 96 | 100 | 4.0 s | 0.294 | 272 ms | 1050 |
| fa desktop | 99 | 100 | 96 | 100 | 0.9 s | 0.013 | 24 ms | 1117 |

Best Practices 96 is the sandbox proxy blocking feed image hosts (console errors), not a site defect.

Main findings:
- **Mobile CLS 0.27–0.29**: `.site-main` shifts once data arrives (no reserved space for the first screen).
- **Mobile LCP**: the intro film poster is the LCP element; the single 435 kB JS chunk delays it.
- `search-index.json` is 2.28 MB and `public/data` is 9.7 MB.

## Lighthouse on the live site (owner's machine, Chrome DevTools, no Performance category)
- `https://archvanta.github.io/frontier/`, mobile EN: Accessibility 100, Best Practices 100, SEO 92.
- Same, mobile FA: Accessibility 100, Best Practices 100, SEO 100.
- Live page has no `<link rel=canonical>`, no `og:image`, and the tab title is always `FRONTIER`.

## axe-core (WCAG 2.1 A/AA), 390 px
`axe-preview.json`: 8 pages (`#/`, explore, picks, archive, sources, about, ai-games, data-centers) × EN/FA × dark/light = 32 runs, **0 violations**.

## Why the news is often hours old
Last 40 runs of `Update news` (2026-12-05 → 2026-12-15): 39 succeeded, 1 failed (a transient `actions/deploy-pages` error, 2026-12-13 20:25). Every run takes about 2 minutes. The cron asks for 48 runs a day (`17,47 * * * *`) but GitHub started only 2–6 a day, 3–10 hours apart (e.g. 02:06 then 07:06 then nothing until after 19:00 on 2026-12-15).

So the delay is **GitHub dropping scheduled runs**, not failures, timeouts, concurrency or the translation model (cached, and runs finish in ~2 min). Changing the workflow cannot make GitHub honour the cron. Free options, for the owner to choose:
1. An external free scheduler (for example cron-job.org) calling `POST /repos/archvanta/frontier/actions/workflows/update-news.yml/dispatches` hourly. Needs a fine-grained token with only `actions:write` on this repo, stored at that service.
2. Leave as is and show the data age honestly in the header (phase 6 adds a "last updated" stamp and a CI warning when data is older than 3 hours).
