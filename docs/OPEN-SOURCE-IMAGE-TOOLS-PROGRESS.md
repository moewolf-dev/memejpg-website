# Open-source image tools — progress ledger

Kickoff: `docs/OPEN-SOURCE-IMAGE-TOOLS-KICKOFF-2026-12-26.md` (workspace) — main site repository
`moewolf-dev/memejpg-website`, baseline commit `2e93b3a`.

## Phase status

| Phase | Status | Evidence |
| --- | --- | --- |
| 1. Inspect release docs, router, tools registry, i18n, MCP, git and live sitemap | Done | `RELEASE.md`, `docs/RELEASE-2026-12-25.md`, router/tools/i18n/MCP inventory; live sitemap read on 2026-12-26 |
| 2. Catalogue 100 unique features + machine JSON, verified upstreams | Done (pre-development) | Commit `d1a5103` — `docs/OPEN-SOURCE-IMAGE-TOOLS-CATALOG.md` + `docs/open-source-image-tools-catalog.json` (100 entries, 38 repositories, 43 npm packages, 0 verification errors) |
| 3. Implement first/second batches (B1 3 tools / 5 items; B2 3 tools / 3 items), i18n, SEO, docs, MCP | Done | B1 commits `5657344`, `c6a78c0`, `a78048f`, `40b984a`, `14a1b4f`; B2 commit `d40dfb0`; see B1/B2 below |
| 4. Pre-deploy gates (type, lint, i18n, unit, build, bundle, verify:dist, E2E) | Done | Latest default E2E 670 passed / 6 skipped / 0 failed, `check-e2e-summary: OK`; bundle 377.3 kB ≤ 380; see gate log below |
| 5. Commit, push, Cloudflare Pages deployment, live smoke | Done | All B1/B2 commits through [51924950108](https://github.com/moewolf-dev/memejpg-website/actions/runs/51924950108) success; production live verification passed 2026-12-26 |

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

### B1 acceptance follow-up (`a78048f`)

- `tests/e2e/functional/determinism.spec.ts`: `chooseFormat()` now scopes to the real
  output-format select (`#collage-format` combobox and `.v-select__content [role="listbox"]`
  options) instead of an unscoped `getByRole('listbox')` that matched navigation drawers.
  The two-run PNG/JPEG/WebP byte-identity and unsupported-format capability assertions are
  unchanged. Passes 3/3 in Chromium, Firefox and WebKit.
- New `tests/e2e/functional/image-toolkit-privacy.spec.ts`: uses the plain
  `@playwright/test` object (no third-party route blocking) and a control baseline from
  `/` and `/tools/batch-image-collage` (observed hosts, never a hard-coded allowlist).
  Synthetic inputs carry unique EXIF Make/Model/Description/Artist/GPS + orientation, XMP,
  JPEG comments, file-name nonces, transparent-border PNG and two differing diff PNGs.
  Navigation settles 4 s plus a viewport-scroll flush while still in the navigation phase;
  `:process` covers import → process → download plus a 1.2 s post-download window. Asserts
  no new navigation hosts, no third-party requests, no non-GET requests, no WebSocket
  frames, and zero file-name/metadata/image-prefix leaks in URLs, headers, bodies or frames.
- `tests/e2e/functional/image-toolkit.spec.ts` fifth test rewritten to the same phase
  separation, deriving same-origin from `new URL(page.url()).hostname` (works locally and on
  `memejpg.com`) with no hard-coded allowlist.
- `sub/image-toolkit/browser/image-io.ts` (+ README): `downloadBlob()` clicks a detached
  blob anchor. An attached synthetic anchor's click bubbled to the site's existing
  document-level GTM click listener and emitted a third-party
  `GET www.googletagmanager.com/a?id=G-…&e=gtm.linkClick` request during download in
  Firefox/dev; detached anchors still download in Chromium, Firefox and WebKit while no
  page click listener sees the synthetic click. No analytics allowlist, request blocking,
  Cloudflare setting or release path was changed.

### Collage gate repair follow-up (`14a1b4f`)

Traces/diffs from the 7 failed default-E2E cases were compared against the pre-B1
`2e93b3a` worktree and current source before changing anything. Three root causes were
fixed without changing any behavioral assertions:

- **Live-preview/full-size race** (`useCollageWorkbench.ts`): `generate()` and
  `generateAnimation()` cleared `previewUrl` but left pending preview timers/tokens alive,
  so an in-flight 480px preview could complete after a finished job and overwrite or block
  the full-size result. Added `cancelPreview()` (clear timer, bump `previewToken`, clear
  `previewing`, release URL) and used it for reset/still/animated starts. Animated export
  now restores the result preview after `renderPreview()` refreshes slot geometry, so the
  `collage-slot-*` pin controls remain available after a GIF/APNG export.
- **Window API panel** (root cause in dev server, not the test): failing trace showed
  clicking `collage-automation-open` triggered Vite's runtime dependency optimization for
  `vuetify/components/VDialog`, which swapped chunk versions and reloaded the page mid-test
  (duplicate Vue instance warnings, `blockScrollStrategy` `classList` error). Cold-cache
  repro also failed test 1 with `Execution context destroyed`. `vite.config.ts` now
  prebundles all 30 Vuetify component subpaths actually used by `src/` + `sub/` via
  `optimizeDeps.include`. Production build/bundle size and app behavior are unchanged.
- **Visual scope/baselines** (`tests/e2e/visual/tool-page.spec.ts` + 6 single-test
  per-engine baselines): confirmed `2e93b3a`'s responsive app bar (hamburger + right drawer
  at <xl widths) is intended and the page has no unintended obstruction or regression.
  - `empty state`: shared fixed app bar was bleeding into the full-page collage snapshot;
    scoped the screenshot to `.collage-page` at a 1280×2400 viewport so the fixed header
    stays outside the element clip. Refreshed only `empty-state.png` per engine
    (Chromium 1200×1943, Firefox/WebKit 1200×1935); reviewed each new image. Shared nav
    coverage remains in the untouched full-page locale/dark/mobile baselines.
  - `finished job`: scrolled the preview into the viewport centre so its element clip
    excludes the fixed app bar, and the race fix now yields the deterministic full-size
    render (purple/blue/green/red/yellow order) in all engines. Refreshed only
    `preview.png` per engine (439×439); old Chromium/WebKit baselines also contained the
    old shared header overlay while all old baselines showed the stale unshuffled preview
    order. Reviewed each actual image.
  - No thresholds, skips, masks, reporter classifications, other snapshots or release flow
    were changed.

## Batch B2 — selected catalogue items

Catalogue items: **#9 批量生成图片尺寸与字节数清单（image-size-report）**, **#26 九宫格自动切片
（nine-grid-slice）**, **#44 色盲预览模拟（colorblind-sim）**. All three are real new
capabilities: existing Collage is a multi-image builder (not a slicer), B1 already owns
EXIF orientation/cleanup and parameter variants of those features, and no batch
size/byte report or colour-vision simulator existed in the site/subdomain tools.

### Upstream verification and dedupe (2026-12-26)

- **#9 `image-size-report`** — `nodeca/probe-image-size` tag `7.5.0`, commit
  `55ab15a2ae532c21dbb4569344279faf3c2f4436`, MIT. Verified tag/commit via GitHub remote
  and npm tarball (`probe-image-size@7.5.0` LICENSE/package.json). First-party compact
  header parser (JPEG/PNG/GIF/WebP/BMP) instead of adding the dependency; reads only the
  first 1 MB of each file; no existing batch size/CSV/JSON report. Does not replace or
  duplicate B1 EXIF orientation handling (header dimensions only).
- **#26 `nine-grid-slice`** — `image-js/image-js` tag `v1.7.1`, commit
  `21d5baabc4f967f947948329a00983f16cf8a05d`, MIT (`crop`); ZIP uses pre-existing
  `fflate`. Verified via GitHub remote + npm tarball. First-party Canvas/RGBA crop and
  ZIP packer; no image-js runtime dependency. Existing Collage nine-grid layout is the
  reverse operation, not a slicer.
- **#44 `colorblind-sim`** — `cantoo-scribe/color-blindness` tag `v1.0.5`, peeled commit
  `986d221f0226ac8de5fb9bcdce0e9af529877188`, MIT. Verified via GitHub remote + npm
  tarball. Compact local Brettel–Viénot–Mollon implementation matching the pinned
  package's actual colour outputs (including its v1.0.5 `deuteranopia` `custom` axis
  mapping, pinned by unit fixtures); no existing colour-blind simulator.

### Delivered routes

| Route | Source | Namespace | Canonical | Launch (2026) | Scope notes |
| --- | --- | --- | --- | --- | --- |
| `/tools/image-size-report` | `sub/image-size-report/` | `window.memejpgImageSizeReport.v1` | `https://memejpg.com/tools/image-size-report` | `2026-12-26` | Up to 100 files, 64 MB/file, header-only JPEG/PNG/GIF/WebP/BMP; per-file errors; CSV + JSON export; format `png/jpeg/gif/webp/bmp` |
| `/tools/nine-grid-slice` | `sub/nine-grid-slice/` | `window.memejpgNineGridSlicer.v1` | `https://memejpg.com/tools/nine-grid-slice` | `2026-12-26` | One raster image; `cover` center-square or `contain` white-padded square; PNG/JPEG tiles; 3×3 ZIP + individual tile downloads |
| `/tools/colorblind-sim` | `sub/colorblind-sim/` | `window.memejpgColorblindSim.v1` | `https://memejpg.com/tools/colorblind-sim` | `2026-12-26` | Up to 20 files; protanopia/deuteranopia/tritanopia/achromatopsia + mild `anomalize`; PNG output + ZIP; accessibility-only notice |

Shared additions: `sub/image-toolkit` gained size/slice/colour cores, browser pipelines,
error prefixes `SIZE`/`SLICE`/`COLOR`, API schema/namespaces and automation examples;
`VITE_IMAGE_TOOLKIT_B2_ENABLED` is the separate no-code rollback switch; tools registry
cards, `/docs` guides, `useSEO` canonical/JSON-LD, `hreflang` sitemap entries (all 8
languages), `verify-dist` assertions and per-tool README/MCP docs were added. The
shared i18n chrome now covers `imageToolkit` 8×64 keys in catalog form; site dictionaries
are 8×228 keys.

Bundle budget stayed frozen at 380 kB: a compact browser i18n runtime
(`src/i18n/runtime.ts`, Vite alias for `vue-i18n`) replaced the unused full message
compiler for the site's actual simple `{placeholder}`/fallback usage (verified by
runtime unit tests + full E2E), saving ~19.6 kB before B2; final total is **377.3 kB
gzip** with all per-chunk budgets untouched. No new dependency, paid service, CDN,
telemetry or Cloudflare setting was added.

### B2 gates and production evidence

- `npm run check`: pass — type-check, eslint, i18n (`imageToolkit 8×64`, site `8×228`,
  docs 8×35), locales 36 components, unit **83 files / 1376 tests**, hygiene 39 specs,
  icons, bundle **377.3 kB** (per-chunk unchanged, ≤ 380).
- `npm run build-only && npm run verify:dist`: pass — 304 files, 12 header rules,
  10 redirect rules, service worker/manifest, new sitemap routes asserted.
- B2 functional E2E (`tests/e2e/functional/image-toolkit-b2.spec.ts`): 4/4 pass in
  Chromium, Firefox, WebKit and production Chromium live run (22.7 s prod).
- Privacy audit (`image-toolkit-privacy.spec.ts`, unblocked base `test`) now covers
  B1 + B2 six tools. Per-tool `:process` phases: **0 requests, `thirdParty: []`, 0
  writes**; no file-name/metadata/image-prefix leaks. Control navigation hosts dev:
  `fonts.googleapis.com`, `fonts.gstatic.com`, `www.google-analytics.com`,
  `www.googletagmanager.com`; production adds `static.cloudflareinsights.com`.
  Chromium dev run observed 1369 requests / leaks 0; production observed 237 requests /
  leaks 0. Passed in all three engines in full E2E and Chromium production live run
  (53.3 s privacy phase; 6/6 B1 live suite).
- Default `PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npm run test:e2e` with cold
  `.vite` cache: **670 passed / 6 skipped / 0 failed** (18.1 m); Chromium 222/0/1,
  Chromium-preview 8/0/0, Firefox 220/0/2, WebKit 220/0/3;
  `check-e2e-summary: status=passed productRegressions=0` → `OK`.
- Production (`d40dfb0`): `node scripts/check-live.mjs https://memejpg.com
  --require-tool --rendered` OK; all three new routes return HTTP 200 and appear in
  `sitemap.xml`; production Chromium B2 functional suite 4/4 passed; canonical/JSON-LD/
  title/tools cards/docs guides verified. Cumulative effective in-site tool routes:
  **10** (Color Tone static + 9 `/tools/*` routes, of which 6 are new B1+B2 routes);
  `/tools` registry cards: **29**. Completed catalogue items: **8 / 100** (B1 five + B2
  three).
- B2 commit: `d40dfb0`; CI run `51924950108` success; Cloudflare Pages deployment
  `c544fd8d-6cfd-434e-b698-e1a822524d36`; rollback: previous main `546064a`
  (`f2152a4d-d11c-4a53-8944-219cf6539ef3`) or feature rollback
  `VITE_IMAGE_TOOLKIT_B2_ENABLED=false` and redeploy.

## Gate log (local, 2026-12-26)

| Gate | Result |
| --- | --- |
| `npm run check` | pass — type-check, eslint, i18n (`imageToolkit 8×64`, site `8×228`), locales 36 components, unit **83 files / 1376 tests**, hygiene 39 specs, icons 89 glyphs, bundle total **377.3 kB** gzip (budget 380; frozen, not raised) |
| `npm run build-only && npm run verify:dist` | pass — 304 files, 12 header rules, 10 redirect rules, service worker + manifest + B2 sitemap routes OK |
| Affected collage suites per engine (`14a1b4f`) | Chromium 36 passed (window-api, animation, slot-replace, visual tool-page); Firefox 26 passed (animation, slot-replace, visual tool-page); WebKit 26 passed (animation, slot-replace, visual tool-page). Cold-cache `window-api.spec.ts` Chromium 10/10 passed after fixing Vite prebundling. |
| `tests/e2e/functional/determinism.spec.ts` | 3/3 pass in Chromium, Firefox and WebKit |
| `tests/e2e/functional/image-toolkit.spec.ts` | 5/5 pass in Chromium, Firefox and WebKit; 5/5 in production Chromium live run |
| `tests/e2e/functional/image-toolkit-b2.spec.ts` | 4/4 pass in Chromium, Firefox, WebKit and production Chromium live run (22.7 s prod); covers size report CSV/JSON + corrupt row, nine-grid cover/contain/JPEG + ZIP entries/pixels, colour-blind upstream pixel fixtures + UI controls, APIs/SEO/tools/docs/dialogs |
| `tests/e2e/functional/image-toolkit-privacy.spec.ts` | 1/1 pass in Chromium, Firefox, WebKit and production Chromium live run (B1+B2 six tools). Dev control hosts: `fonts.googleapis.com`, `fonts.gstatic.com`, `www.google-analytics.com`, `www.googletagmanager.com`; production adds `static.cloudflareinsights.com`. All six tools' processing phases: 0 requests, `thirdParty: []`, 0 writes; **1369** requests observed dev / **237** production; leaks 0 |
| 3-browser B1 run (`determinism` + `image-toolkit` + `image-toolkit-privacy`) | 27/27 pass (9 per engine) |
| Default `PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npm run test:e2e` (cold `.vite` cache, `d40dfb0`) | **pass** — **670 passed, 6 skipped, 0 failed** (18.1 m); Chromium 222/0/1, Chromium-preview 8/0/0, Firefox 220/0/2, WebKit 220/0/3. `check-e2e-summary: status=passed productRegressions=0` → `OK`. Earlier B1 baseline run (`14a1b4f`) was 658 passed / 6 skipped / 0 failed; B2 added 12 E2E cases and extended privacy audit without failures. |
| Related existing E2E (image-fit-tools, tools-list, language-switcher, seo, privacy) — chromium | 24/24 pass |

## Commit / deployment record

| Item | Value |
| --- | --- |
| Catalogue commit | `d1a5103` |
| B1 implementation commit | `5657344` |
| B1 deployment record commit | `c6a78c0` |
| B1 verification follow-up commit | `a78048f` |
| B1 ledger backfill commit | `40b984a` |
| Collage gate repair commit | `14a1b4f` |
| B2 implementation commit | `d40dfb0` |
| CI workflow runs | `51902347078` — completed/success (`5657344`); `51902720337` — completed/success (`c6a78c0`); `51909056867` — completed/success (`a78048f`); `51911970950` — completed/success (`40b984a`); `51917625475` — completed/success (`14a1b4f`); `51924950108` — completed/success (`d40dfb0`) |
| Cloudflare Pages deployments | Existing Git integration, check-runs success: `5657344` → `7b157584-66c4-4e42-92df-2d4d7e9d07c7`; `c6a78c0` → `921e0ef7-e26f-4ab5-8f11-04fa45190fd3`; `a78048f` → `0efbbf36-6d2a-46e6-8aba-8307420a24a3`; `40b984a` → `34d7a3f0-e0a5-481a-a355-bccdab8a9109`; `14a1b4f` → `c83ce246-5cec-4a60-8ca9-96d88c104932`; `d40dfb0` → `c544fd8d-6cfd-434e-b698-e1a822524d36` |
| Live smoke (`a78048f`) | `node scripts/check-live.mjs https://memejpg.com --require-tool --rendered` OK; production Chromium live config ran `image-toolkit.spec.ts` + `image-toolkit-privacy.spec.ts` 6/6 pass (52.4 s): control navigation hosts `fonts.googleapis.com`, `fonts.gstatic.com`, `static.cloudflareinsights.com`, `www.google-analytics.com`, `www.googletagmanager.com`; exif/trim/diff processing phases 0 requests / 0 third-party / 0 writes; 173 requests observed, leaks 0. Earlier `5657344` import→process→download smoke also passed: EXIF JPEG with GPS `31.233333, 121.466667` + orientation 6 → `gps` mode `live-photo-clean.jpg` (876 B, GPS gone, camera EXIF kept), `all` + orientation fix 2×4 JPEG (321 B, no Exif, top red / bottom blue); trim 120×80 transparent border → 70×45 PNG; diff 40×30 black vs 1 changed block → 40/1200 px (3.3333%) grayscale+green PNG; 0 page errors |
| Live smoke (`14a1b4f`) | `node scripts/check-live.mjs https://memejpg.com --require-tool --rendered` OK; production Chromium live config `image-toolkit.spec.ts` + `image-toolkit-privacy.spec.ts` 6/6 pass (53.2 s): control hosts include `static.cloudflareinsights.com`; exif/trim/diff processing phases 0 requests / 0 third-party / 0 writes; 172 requests observed, leaks 0. Production Chromium collage animation slot-pin test also passed 1/1 (4.5 s). |
| Live smoke (`d40dfb0`) | `check-live --require-tool --rendered` OK; new routes HTTP 200 and in sitemap; production Chromium B2 functional suite 4/4 (22.7 s); production Chromium `image-toolkit.spec.ts` + extended `image-toolkit-privacy.spec.ts` 6/6 (1.2 m; privacy 53.3 s, six tools phases 0/0/0, 237 requests, leaks 0). |
| Rollback pointer | Pre-B1 main `2e93b3a`; known B1-good deployments `c6a78c0` (`921e0ef7-e26f-4ab5-8f11-04fa45190fd3`) / `5657344` (`7b157584-66c4-4e42-92df-2d4d7e9d07c7`); collage repair can roll back to `40b984a` (`34d7a3f0-e0a5-481a-a355-bccdab8a9109`); B2 can roll back to `546064a` (`f2152a4d-d11c-4a53-8944-219cf6539ef3`) or `VITE_IMAGE_TOOLKIT_B2_ENABLED=false`; code-free B1 rollback: `VITE_IMAGE_TOOLKIT_ENABLED=false` and redeploy |
