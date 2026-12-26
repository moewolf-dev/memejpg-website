# Image toolkit (shared module)

Shared source for the B1, B2 and B3 in-site tools:

- `sub/exif-cleaner/` → `/tools/exif-cleaner`
- `sub/trim-image-borders/` → `/tools/trim-image-borders`
- `sub/image-diff/` → `/tools/image-diff`
- `sub/image-size-report/` → `/tools/image-size-report`
- `sub/nine-grid-slice/` → `/tools/nine-grid-slice`
- `sub/colorblind-sim/` → `/tools/colorblind-sim`
- `sub/region-mosaic/` → `/tools/region-mosaic`
- `sub/palette-css/` → `/tools/palette-css`
- `sub/blurhash/` → `/tools/blurhash`

It is a source module, not a separate app. All nine routes ship in the main Vite
build and Cloudflare Pages deployment. This module must not gain a `package.json`,
`vite.config.*` or `wrangler.*` (see `sub/README.md`). B1 routes share the
`VITE_IMAGE_TOOLKIT_ENABLED` rollback switch; B2 routes share
`VITE_IMAGE_TOOLKIT_B2_ENABLED`; B3 routes share
`VITE_IMAGE_TOOLKIT_B3_ENABLED`.

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure JPEG/EXIF parsing and rewriting (`exif.ts`), trim bounds (`trim.ts`), compact RGBA pixel diff (`diff.ts`), header size probe/report (`size-report.ts`), nine-grid geometry (`slice.ts`), colour-blind simulation (`colorblind.ts`), region masking (`mosaic.ts`), palette extraction/OKLCH (`palette.ts`), BlurHash encode/decode (`blurhash.ts`), stable errors and config normalization |
| `browser/` | Decode/encode via Canvas, file/ZIP download helpers, sequential pipelines |
| `composables/` | Shared batch queue, job snapshots, cancellation and versioned page-API host |
| `automation/` | Versioned page API (`window.*.v1`) and JSON-schema method descriptors |
| `components/` | Shared MCP / Agent API dialog |
| `i18n/` | Shared `imageToolkit.*` chrome plus `exifCleaner.*`, `trimBorders.*`, `imageDiff.*`, `sizeReport.*`, `slice.*`, `colorblind.*`, `mosaic.*`, `palette.*`, `blurhash.*` copy in 8 languages |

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
- **Region mosaic (B3).** Opaque `solid` masking is the default and the only reliable
  redaction; `pixelate` and `blur` are offered with an explicit "not secure" warning.
  Rectangles are clamped to image bounds, pixels outside selections stay untouched,
  and output is re-encoded flat PNG without source metadata/layers/thumbnails.
- **Palette to CSS (B3).** Independent 5-bit RGB histogram + weighted median-cut
  extraction (2–10 colours, skipping transparent/near-white when possible) and
  standard sRGB→Oklab→OKLCH conversion; exports `--color-N` and `--color-N-oklch`.
- **BlurHash (B3).** Independent encode/decode for 1–9 × 1–9 components (default
  4×3); large inputs are sampled at ≤64 px, the hash is shown/downloaded as `.txt`,
  and a decoded PNG preview (≤32 px edge) is rendered locally. Encoded fixtures match
  `blurhash@2.0.5`.
- **ZIP writer.** All toolkit/collage/image-fit archives use the shared store-only
  writer in `src/lib/zip-store.ts` (images are already compressed; no runtime fflate
  import), keeping the total JS budget below 380 kB gzip.
- **Downloads stay local.** `downloadBlob()` keeps its temporary blob anchor
  detached from the document. Chromium, Firefox and WebKit all honour the download
  action on a detached anchor, while document-level analytics click listeners
  (the existing site-wide GA/GTM measurement) cannot see the synthetic click and
  therefore emit no extra third-party `linkClick` request during export.
- Limits: 64 MB per file, 8192 px per edge, 16,777,216 pixels per image, 300 MB per
  ZIP. Exif: up to 50 files; trim: up to 20 files; diff: exactly 2 files; size report:
  up to 100 files (header-only); nine-grid: exactly 1 file; colour-blind: up to 20 files;
  region mosaic: 1 file and at least 1 region; palette CSS: 1 file; BlurHash: 1 file.
- All three batches deliberately use compact first-party implementations (EXIF
  parser/rewriter, RGBA diff, masking, palette and BlurHash codecs) to stay inside the
  frozen 380 kB gzip JS budget. Upstream candidates and their pinned licenses are
  recorded in `docs/open-source-image-tools-catalog.json` and distinguished from the
  independent implementations in `docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md` and each
  tool's README; no upstream code was copied and none is imported at runtime.

## Tests

```bash
npx vitest run sub/image-toolkit
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

Public automation contracts live in each tool's `MCP.md`.
