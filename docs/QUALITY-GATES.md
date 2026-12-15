# Quality gates

A phase is complete only when its gate commands ran and passed. Record the actual output summary in the phase doc's **Evidence** section. A gate that was not run is reported as "not run".

| Gate | Command | Applies from |
|---|---|---|
| Install | `npm ci` | Phase 1 |
| Types | `npm run typecheck` | Phase 1 |
| Lint | `npm run lint` | Phase 1 |
| Unit (web) | `npm test` | Phase 1 |
| Build (live) | `npm run build` — asset URLs must start with `/frontier/`; live bundle must not contain `[MOCK]` | Phase 1 |
| Build (mock) | `npm run build:mock` | Phase 1 |
| E2E | `npm run build:mock && npx playwright test` (375/768/1440 px, en + fa, overflow, deep links, hero behaviour) | Phase 2 |
| Pipeline | `cd pipeline && python -m pytest -q` | Phase 4 |
| Idempotency | run the collector twice on fixtures → second run writes nothing | Phase 4 |
| Workflows | YAML parse + `actionlint` when available | Phase 8 |
| Deploy | Actions run `success` + `page_url` from `actions/deploy-pages` + HTTP 200 on the URL and `data/meta.json` | Phase 8 |
| Security | no `dangerouslySetInnerHTML`; URL scheme allowlist; secret grep; workflow permissions review | Phase 9 |

Critical gates (types, unit, pipeline, build, deploy) block the next phase. Non-critical issues are listed in `docs/release/KNOWN-LIMITATIONS.md` with severity.

## Built-site gates (phase 7, `npm run quality`)

Runs in CI on the mock build (`dist-mock`, prerendered heads, no third-party images) after `npm run build:mock`; a failure fails the job.

- Built files: CSP meta on every page, no inline script except JSON-LD, `rel=noopener` on new-tab links, every internal link/asset resolves, every sitemap URL has a page.
- Screenshots at 360 / 390 / 768 px (artifact `quality-report`), failing on horizontal overflow.
- Lighthouse mobile, median of 3: Performance ≥ 80, Accessibility / Best Practices / SEO = 100, CLS ≤ 0.05 (`quality-budgets.json`). Scores were 89–95 / 100 / 100 / 100 when added.
- axe WCAG 2.1 A/AA in both languages and themes stays in `e2e/a11y.spec.ts`.

To block merging on a failure, require the CI check in the branch protection of `main`.
