# Image toolkit (shared module)

Shared source for the B1–B5 in-site tools:

- `sub/exif-cleaner/` → `/tools/exif-cleaner`
- `sub/trim-image-borders/` → `/tools/trim-image-borders`
- `sub/image-diff/` → `/tools/image-diff`
- `sub/image-size-report/` → `/tools/image-size-report`
- `sub/nine-grid-slice/` → `/tools/nine-grid-slice`
- `sub/colorblind-sim/` → `/tools/colorblind-sim`
- `sub/region-mosaic/` → `/tools/region-mosaic`
- `sub/palette-css/` → `/tools/palette-css`
- `sub/blurhash/` → `/tools/blurhash`
- `sub/icc-viewer/` → `/tools/icc-viewer`
- `sub/color-replace/` → `/tools/color-replace`
- `sub/animation-frames/` → `/tools/animation-frames`
- `sub/extract-thumbnail/` → `/tools/extract-thumbnail`
- `sub/histogram-view/` → `/tools/histogram-view`
- `sub/watermark/` → `/tools/watermark`

It is a source module, not a separate app. All fifteen routes ship in the main Vite
build and Cloudflare Pages deployment. This module must not gain a `package.json`,
`vite.config.*` or `wrangler.*` (see `sub/README.md`). B1 routes share the
`VITE_IMAGE_TOOLKIT_ENABLED` rollback switch; B2 routes share
`VITE_IMAGE_TOOLKIT_B2_ENABLED`; B3 routes share
`VITE_IMAGE_TOOLKIT_B3_ENABLED`; B4 routes share
`VITE_IMAGE_TOOLKIT_B4_ENABLED`; B5 routes share
`VITE_IMAGE_TOOLKIT_B5_ENABLED`. All fifteen toolkit views are emitted as one
lazy `toolkit-views` chunk (still loaded only on a toolkit route) so the frozen
total gzip budget does not pay per-chunk dictionary overhead fifteen times.

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure JPEG/EXIF parsing and rewriting (`exif.ts`), trim bounds (`trim.ts`), compact RGBA pixel diff (`diff.ts`), header size probe/report (`size-report.ts`), nine-grid geometry (`slice.ts`), colour-blind simulation (`colorblind.ts`), region masking (`mosaic.ts`), palette extraction/OKLCH (`palette.ts`), BlurHash encode/decode (`blurhash.ts`), ICC header/tag/container parsing (`icc.ts`), tolerance colour replacement (`replace.ts`), GIF/APNG compositing and thumbnails (`gif.ts`, `apng.ts`, `animation.ts`), EXIF IFD1 thumbnail extraction (`exif.ts`), RGB/luminance histograms (`histogram.ts`), watermark config/placement (`watermark.ts`), stable errors and config normalization |
| `browser/` | Decode/encode via Canvas, file/ZIP download helpers, sequential pipelines |
| `composables/` | Shared batch queue, job snapshots, cancellation and versioned page-API host |
| `automation/` | Versioned page API (`window.*.v1`) and JSON-schema method descriptors |
| `components/` | Shared MCP / Agent API dialog |
| `i18n/` | Shared `imageToolkit.*` chrome plus `exifCleaner.*`, `trimBorders.*`, `imageDiff.*`, `sizeReport.*`, `slice.*`, `colorblind.*`, `mosaic.*`, `palette.*`, `blurhash.*`, `icc.*`, `replace.*`, `frames.*`, `thumb.*`, `hist.*`, `watermark.*` copy in 8 languages |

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
- **ICC viewer (B4).** Read-only JPEG (multi-segment APP2), PNG `iCCP`
  (browser `DecompressionStream('deflate')`) and WebP `ICCP` extraction; lenient
  header/tag parsing reports truncation/warnings without crashing; 32 MB file and
  1 MiB profile limits; never infers gamut coverage or colour accuracy from
  approximate data.
- **Colour replace (B4).** Per-pixel sRGB Euclidean distance threshold (tolerance
  0–100% of √3×255) replaces the target RGB but preserves every pixel's alpha and
  skips fully transparent pixels; flattened sanitized PNG output.
- **Animation frames (B4).** Independent GIF87a/89a (LZW, palette, interlace,
  disposal 0–3, transparency) and APNG (8-bit non-interlaced colour types 0/2/3/4/6,
  dispose 0–2, blend 0/1, offsets/delays) compositing; outputs sanitized PNG frames
  plus a ≤160 px first-frame thumbnail in a ZIP. Static PNG and other formats are
  rejected; limits: 32 MB file, 100 frames, 4M px/frame, 32M total frame pixels.
- **EXIF thumbnail extraction (B5).** Reads only the original JPEG IFD1 embedded
  thumbnail (`0x0201`/`0x0202`), returns the raw JPEG bytes unchanged (no re-encode),
  and reports explicit JSON reasons (`no-exif`, `invalid-exif`, `no-thumbnail`,
  `truncated-thumbnail`, `invalid-thumbnail`) when none is usable — never fabricates
  a substitute from full pixels. Limits: 32 MB file, 1 MiB thumbnail.
- **Histogram & exposure (B5).** Pure 256-bin RGB and Rec.709 luminance histograms
  (transparent pixels skipped, deterministic sampling cap 1,000,000 pixels), mean
  luminance, highlight clipping (`max >= 250`) and shadow clipping (`max <= 5`);
  downloads a JSON report with all four arrays.
- **Batch watermark (B5).** Canvas 2D text or user-supplied raster logo (≤ 16 MB),
  opacity 0–100, rotation −180..180, five positions or centred tiling, scale 5–200%
  for images; textured/rotated stamp blending and placement counts are covered by
  synthetic-pixel tests. Exports flattened metadata-stripped PNG (≤ 20 images) or ZIP.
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
  region mosaic: 1 file and at least 1 region; palette CSS: 1 file; BlurHash: 1 file;
  ICC viewer: 1 file (JPEG/PNG/WebP); colour replace: 1 file; animation frames: 1 GIF/APNG;
  extract thumbnail: 1 JPEG (32 MB file / 1 MiB thumbnail); histogram: 1 image;
  watermark: up to 20 images, logo ≤ 16 MB, text ≤ 200 chars.
- All five batches deliberately use compact first-party implementations (EXIF
  parser/rewriter/thumbnail extractor, RGBA diff, masking, palette and BlurHash codecs,
  histogram, Canvas watermark compositor) to stay inside the frozen 380 kB gzip JS
  budget. Upstream candidates and their pinned licenses are recorded in
  `docs/open-source-image-tools-catalog.json` and distinguished from the independent
  implementations in `docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md` and each tool's README;
  no upstream code was copied and none is imported at runtime.

## Tests

```bash
npx vitest run sub/image-toolkit
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

Public automation contracts live in each tool's `MCP.md`.
