# Image toolkit (shared module)

Shared source for the first-batch in-site tools:

- `sub/exif-cleaner/` → `/tools/exif-cleaner`
- `sub/trim-image-borders/` → `/tools/trim-image-borders`
- `sub/image-diff/` → `/tools/image-diff`

It is a source module, not a separate app. All three routes ship in the main Vite
build and Cloudflare Pages deployment. This module must not gain a `package.json`,
`vite.config.*` or `wrangler.*` (see `sub/README.md`).

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure JPEG/EXIF parsing and rewriting (`exif.ts`), trim bounds (`trim.ts`), compact RGBA pixel diff (`diff.ts`), stable errors and config normalization |
| `browser/` | Decode/encode via Canvas, file/ZIP download helpers, sequential pipelines |
| `composables/` | Shared batch queue, job snapshots, cancellation and versioned page-API host |
| `automation/` | Versioned page API (`window.*.v1`) and JSON-schema method descriptors |
| `components/` | Shared MCP / Agent API dialog |
| `i18n/` | Shared `imageToolkit.*` chrome plus `exifCleaner.*`, `trimBorders.*`, `imageDiff.*` copy in 8 languages |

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
- **Downloads stay local.** `downloadBlob()` keeps its temporary blob anchor
  detached from the document. Chromium, Firefox and WebKit all honour the download
  action on a detached anchor, while document-level analytics click listeners
  (the existing site-wide GA/GTM measurement) cannot see the synthetic click and
  therefore emit no extra third-party `linkClick` request during export.
- Limits: 64 MB per file, 8192 px per edge, 16,777,216 pixels per image, 300 MB per
  ZIP. Exif: up to 50 files; trim: up to 20 files; diff: exactly 2 files.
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
