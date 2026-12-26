# Open-source image tools — progress ledger

Kickoff: `docs/OPEN-SOURCE-IMAGE-TOOLS-KICKOFF-2026-12-26.md` (workspace) — main site repository
`moewolf-dev/memejpg-website`, baseline commit `2e93b3a`.

## Phase status

| Phase | Status | Evidence |
| --- | --- | --- |
| 1. Inspect release docs, router, tools registry, i18n, MCP, git and live sitemap | Done | `RELEASE.md`, `docs/RELEASE-2026-12-25.md`, router/tools/i18n/MCP inventory; live sitemap read on 2026-12-26 |
| 2. Catalogue 100 unique features + machine JSON, verified upstreams | Done (pre-development) | Commit `d1a5103` — `docs/OPEN-SOURCE-IMAGE-TOOLS-CATALOG.md` + `docs/open-source-image-tools-catalog.json` (100 entries, 38 repositories, 43 npm packages, 0 verification errors) |
| 3. Implement first batch (3 tools / 5 catalogue items), i18n, SEO, docs, MCP | Implemented, local gates pending | This file; see B1 below |
| 4. Pre-deploy gates (type, lint, i18n, unit, build, bundle, verify:dist, E2E) | In progress | See gate log below |
| 5. Commit, push, Cloudflare Pages deployment, live smoke | Done | Commit `5657344`; CI run [51902347078](https://github.com/moewolf-dev/memejpg-website/actions/runs/51902347078) success; live sitemap/routes + import→process→download smoke passed 2026-12-26 |

## Batch B1 — selected catalogue items

Catalogue items: **#1 EXIF 信息查看**, **#2 导出图片元数据 JSON**, **#3 EXIF 隐私清理
（GPS/全部元数据/方向纠正）**, **#24 自动裁边（透明边/纯色边）**, **#87 两图像素差异热图**.
Delivered as three in-site routes sharing `sub/image-toolkit/`:

| Route | Source | Namespace | Scope notes |
| --- | --- | --- | --- |
| `/tools/exif-cleaner` | `sub/exif-cleaner/` | `window.memejpgExifCleaner.v1` | **JPEG only in B1** (PNG metadata is a later batch). GPS mode rebuilds EXIF without GPS IFD + drops thumbnail/XMP/IPTC/comments; all mode strips metadata, optionally keeps ICC; orientation fix re-encodes at JPEG 0.92 then strips Canvas-added ICC. Compact local TIFF/JPEG implementation instead of bundling exifr/piexifjs to stay inside the frozen JS budget. |
| `/tools/trim-image-borders` | `sub/trim-image-borders/` | `window.memejpgBorderTrimmer.v1` | Transparent alpha and uniform-colour modes; PNG/JPEG output; batch ZIP; `TRIM-1002` for empty/solid images. |
| `/tools/image-diff` | `sub/image-diff/` | `window.memejpgImageDiff.v1` | Compact first-party RGBA channel-difference heatmap (pixelmatch remains the upstream reference in the catalogue); threshold, highlight colour, reject/pad behaviour; PNG diff download. |

Shared contract: `sub/image-toolkit/README.md`; per-tool user docs + `MCP.md`; 8-language
UI (`imageToolkit.*` + `tools.*`), `/docs` hub entries, `/tools` registry, sitemap +
hreflang, canonical + SoftwareApplication JSON-LD, `VITE_IMAGE_TOOLKIT_ENABLED` rollback flag.

### Deliberate scope/dedupe notes

- No existing subdomain or in-site tool was modified; no new subdomain, Worker, Pages
  project, paid service, third-party CDN or upload endpoint.
- Bundle gate is frozen: all JS gzip must stay ≤ 380 kB (`scripts/check-bundle.mjs`).
  Passing this required terse 8-language copy and compact first-party EXIF/diff code;
  no threshold was raised.
- E2E uses synthetic JPEG/PNG images generated in-browser (canvas + injected EXIF APP1),
  covering import → process → download and inspecting downloaded bytes/metadata.

## Gate log (local, 2026-12-26)

| Gate | Result |
| --- | --- |
| `npm run type-check` | pass |
| `npx eslint . --max-warnings=0` | pass |
| `npm run i18n:check` | pass (imageToolkit 8×45, docs 8×35, site 8×222) |
| `npm run locales:check` | pass (33–34 components) |
| `npx vitest run` | pass (79 files / 1355 tests at last full run; rerun before push) |
| `npm run build-only` | pass |
| `npm run check:bundle` | pass — total 379.9 kB gzip (budget 380; frozen, not raised) |
| `npm run verify:dist` | pass |
| New E2E `tests/e2e/functional/image-toolkit.spec.ts` | 5/5 pass in chromium, firefox, webkit |
| Related existing E2E (image-fit-tools, tools-list, language-switcher, seo, privacy) — chromium | 24/24 pass |
| `tests/e2e/functional` + `tests/e2e/automation` — chromium | 132 passed, 1 skipped, 3 failed; failures are the pre-existing `determinism.spec.ts` strict-mode `getByRole('listbox')` mismatch (3 nav/listbox elements), unrelated to B1 files (test untouched) |

## Commit / deployment record

| Item | Value |
| --- | --- |
| Catalogue commit | `d1a5103` |
| B1 implementation commit | `5657344` |
| CI workflow run | `51902347078` — completed/success (push, `main`, 2026-12-26) |
| Cloudflare Pages deployment | Deployed via the existing Git integration; live `sitemap.xml` exposes the three new paths and `/tools/exif-cleaner`, `/tools/trim-image-borders`, `/tools/image-diff` return `200 text/html` (server date 2026-12-26T05:23:41Z). The Cloudflare deployment UUID is not exposed by the Pages API without dashboard credentials and is not fabricated here — check Pages → Deployments for commit `5657344`. |
| Live smoke | `node scripts/check-live.mjs https://memejpg.com --require-tool --rendered` OK; Playwright live smoke against the production origin: EXIF JPEG with GPS `31.233333, 121.466667` + orientation 6 → `gps` mode returned `live-photo-clean.jpg` (876 B, GPS gone, camera EXIF kept), `all` + orientation fix returned 2×4 JPEG (321 B, no Exif, top red / bottom blue); trim 120×80 transparent border → 70×45 PNG (removed 15/10/35/25 px); diff 40×30 black vs 1 changed block → 40/1200 px (3.3333%) grayscale+green PNG; 0 page errors. |
| Rollback pointer | Previous main commit `2e93b3a` (Pages dashboard → Deployments → Rollback to the deployment before `5657344`); code-free feature rollback: `VITE_IMAGE_TOOLKIT_ENABLED=false` and redeploy |
