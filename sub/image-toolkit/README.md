# Image toolkit (shared module)

Shared source for the B1 and B2 in-site tools:

- `sub/exif-cleaner/` → `/tools/exif-cleaner`
- `sub/trim-image-borders/` → `/tools/trim-image-borders`
- `sub/image-diff/` → `/tools/image-diff`
- `sub/image-size-report/` → `/tools/image-size-report`
- `sub/nine-grid-slice/` → `/tools/nine-grid-slice`
- `sub/colorblind-sim/` → `/tools/colorblind-sim`

It is a source module, not a separate app. All six routes ship in the main Vite
build and Cloudflare Pages deployment. This module must not gain a `package.json`,
`vite.config.*` or `wrangler.*` (see `sub/README.md`). B1 routes share the
`VITE_IMAGE_TOOLKIT_ENABLED` rollback switch; B2 routes share
`VITE_IMAGE_TOOLKIT_B2_ENABLED`.

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure JPEG/EXIF parsing and rewriting (`exif.ts`), trim bounds (`trim.ts`), compact RGBA pixel diff (`diff.ts`), header size probe/report (`size-report.ts`), nine-grid geometry (`slice.ts`), colour-blind simulation (`colorblind.ts`), stable errors and config normalization |
| `browser/` | Decode/encode via Canvas, file/ZIP download helpers, sequential pipelines |
| `composables/` | Shared batch queue, job snapshots, cancellation and versioned page-API host |
| `automation/` | Versioned page API (`window.*.v1`) and JSON-schema method descriptors |
| `components/` | Shared MCP / Agent API dialog |
| `i18n/` | Shared `imageToolkit.*` chrome plus `exifCleaner.*`, `trimBorders.*`, `imageDiff.*`, `sizeReport.*`, `slice.*`, `colorblind.*` copy in 8 languages |

## Processing decisions

- Everything runs in the browser; files are never uploaded and no third-party
  request is made by these tools.
- **EXIF cleaner (first batch scope: JPEG).** Pure local TIFF/IFD parser and
  lossless JPEG segment cleaner. `gps` mode rewrites the EXIF TIFF without the
  GPS IFD (and drops IFD1 thumbnails, XMP, IPTC, comments), preserving camera EXIF
  and orientation on JPEG. `all` mode removes APP1–APP13/APP15/COM metadata while
  optionally keeping ICC. When orientation is not 1 and “apply orientation” is on,
  pixels are rotated with Canvas and re-encoded (JPEG quality 0.92), then metadata
  is stripped again because Canvas may attach an sRGB ICC profile.
- **Trim borders.** Scans RGBA pixels for alpha or uniform-border bounds, then crops
  and encodes PNG or JPEG (white-flattened). Fully transparent/single-colour inputs
  report `TRIM-1002` instead of writing an empty file.
- **Image diff.** Sequential per-pixel comparison of decoded RGBA buffers; changed
  pixels use the chosen highlight colour and unchanged pixels are dimmed towards
  white. Different sizes are rejected unless `mismatch: 'pad'` is selected.
- **Image size report (B2).** Header-only probes for JPEG/PNG/GIF/WebP/BMP; reads
  at most the first 1 MB per file, records per-file failures, and exports CSV/JSON
  without uploading anything.
- **Nine-grid slicer (B2).** Center-crops a square (`cover`) or centres the full
  image on a white square (`contain`), splits 3×3 with full pixel coverage, and
  packs PNG/JPEG tiles into a ZIP (plus individual tile downloads).
- **Colour-blind simulator (B2).** Brettel–Viénot–Mollon per-pixel simulation for
  protanopia/deuteranopia/tritanopia/achromatopsia with optional mild anomaly blend;
  output is always lossless PNG. Output matches the pinned upstream package fixture
  values in `core/colorblind.spec.ts`.
- **Downloads stay local.** `downloadBlob()` keeps its temporary blob anchor
  detached from the document. Chromium, Firefox and WebKit all honour the download
  action on a detached anchor, while document-level analytics click listeners
  (the existing site-wide GA/GTM measurement) cannot see the synthetic click and
  therefore emit no extra third-party `linkClick` request during export.
- Limits: 64 MB per file, 8192 px per edge, 16,777,216 pixels per image, 300 MB per
  ZIP. Exif: up to 50 files; trim: up to 20 files; diff: exactly 2 files; size report:
  up to 100 files (header-only); nine-grid: exactly 1 file; colour-blind: up to 20 files.
- The first batch deliberately uses compact first-party implementations (EXIF
  parser/rewriter and RGBA diff) to stay inside the frozen 380 kB gzip JS budget.
  Upstream candidates and their pinned licenses are recorded in
  `docs/open-source-image-tools-catalog.json`; first-batch notes are in
  `docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md`.

## Tests

```bash
npx vitest run sub/image-toolkit
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

Public automation contracts live in each tool's `MCP.md`.
