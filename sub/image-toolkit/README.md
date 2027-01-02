# Image toolkit (shared module)

Shared source for the B1–B37 in-site tools:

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
- `sub/metadata-compare/` → `/tools/metadata-compare`
- `sub/unsharp-mask/` → `/tools/unsharp-mask`
- `sub/chroma-key/` → `/tools/chroma-key`
- `sub/exif-rename/` → `/tools/exif-rename`
- `sub/long-image-slice/` → `/tools/long-image-slice`
- `sub/rgb-split/` → `/tools/rgb-split`
- `sub/magic-format-detect/` → `/tools/magic-format-detect`
- `sub/flatten-background/` → `/tools/flatten-background`
- `sub/pixel-nearest/` → `/tools/pixel-nearest`
- `sub/circle-crop/` → `/tools/circle-crop`
- `sub/threshold/` → `/tools/threshold`
- `sub/color-picker-contrast/` → `/tools/color-picker-contrast`
- `sub/exif-copyright/` → `/tools/exif-copyright`
- `sub/batch-flip/` → `/tools/batch-flip`
- `sub/normal-map/` → `/tools/normal-map`
- `sub/add-border/` → `/tools/add-border`
- `sub/duotone/` → `/tools/duotone`
- `sub/alpha-extract/` → `/tools/alpha-extract`
- `sub/color-correct/` → `/tools/color-correct`
- `sub/pwa-icons/` → `/tools/pwa-icons`
- `sub/blank-detect/` → `/tools/blank-detect`
- `sub/blend-modes/` → `/tools/blend-modes`
- `sub/sprite-split/` → `/tools/sprite-split`
- `sub/blur-detect/` → `/tools/blur-detect`
- `sub/sprite-pack/` → `/tools/sprite-pack`
- `sub/exposure-detect/` → `/tools/exposure-detect`
- `sub/scale-measure/` → `/tools/scale-measure`
- `sub/percent-crop/` → `/tools/percent-crop`
- `sub/channel-merge/` → `/tools/channel-merge`
- `sub/rotate-expand/` → `/tools/rotate-expand`
- `sub/mask-coverage/` → `/tools/mask-coverage`
- `sub/median-denoise/` → `/tools/median-denoise`
- `sub/alpha-mask/` → `/tools/alpha-mask`
- `sub/histogram-equalize/` → `/tools/histogram-equalize`
- `sub/emboss/` → `/tools/emboss`
- `sub/connected-components/` → `/tools/connected-components`
- `sub/dither/` → `/tools/dither`
- `sub/clahe/` → `/tools/clahe`
- `sub/sha256-dedupe/` → `/tools/sha256-dedupe`
- `sub/warp-polar/` → `/tools/warp-polar`
- `sub/cmyk-separation/` → `/tools/cmyk-separation`
- `sub/damaged-detect/` → `/tools/damaged-detect`
- `sub/levels/` → `/tools/levels`
- `sub/defringe/` → `/tools/defringe`
- `sub/template-match/` → `/tools/template-match`
- `sub/edge-detect/` → `/tools/edge-detect`
- `sub/alpha-shadow/` → `/tools/alpha-shadow`
- `sub/ssim/` → `/tools/ssim`
- `sub/perspective-straighten/` → `/tools/perspective-straighten`
- `sub/mask-composite/` → `/tools/mask-composite`
- `sub/phash-group/` → `/tools/phash-group`
- `sub/responsive-pack/` → `/tools/responsive-pack`
- `sub/deskew/` → `/tools/deskew`
- `sub/posterize/` → `/tools/posterize`
- `sub/multipage-tiff/` → `/tools/multipage-tiff`
- `sub/oil-paint/` → `/tools/oil-paint`
- `sub/reflection/` → `/tools/reflection`
- `sub/images-to-pdf/` → `/tools/images-to-pdf`
- `sub/alpha-feather/` → `/tools/alpha-feather`
- `sub/adaptive-threshold/` → `/tools/adaptive-threshold`
- `sub/tiff-split/` → `/tools/tiff-split`
- `sub/motion-blur/` → `/tools/motion-blur`
- `sub/sketch/` → `/tools/sketch`
- `sub/png-palette-quantize/` → `/tools/png-palette-quantize`
- `sub/frames-to-gif/` → `/tools/frames-to-gif`
- `sub/pixel-grid/` → `/tools/pixel-grid`
- `sub/png-lossless-optimize/` → `/tools/png-lossless-optimize`
- `sub/blur-background/` → `/tools/blur-background`
- `sub/gaussian-blur/` → `/tools/gaussian-blur`
- `sub/gif-edit/` → `/tools/gif-edit`
- `sub/vector-trace/` → `/tools/vector-trace`
- `sub/thumbhash/` → `/tools/thumbhash`
- `sub/svg-rasterize/` → `/tools/svg-rasterize`
- `sub/svg-optimize/` → `/tools/svg-optimize`
- `sub/date-stamp/` → `/tools/date-stamp`

It is a source module, not a separate app. All ninety routes ship in the main Vite
build and Cloudflare Pages deployment. This module must not gain a `package.json`,
`vite.config.*` or `wrangler.*` (see `sub/README.md`). B1 routes share the
`VITE_IMAGE_TOOLKIT_ENABLED` rollback switch; B2 routes share
`VITE_IMAGE_TOOLKIT_B2_ENABLED`; B3 routes share
`VITE_IMAGE_TOOLKIT_B3_ENABLED`; B4 routes share
`VITE_IMAGE_TOOLKIT_B4_ENABLED`; B5 routes share
`VITE_IMAGE_TOOLKIT_B5_ENABLED`; B6 routes share
`VITE_IMAGE_TOOLKIT_B6_ENABLED`; B7 routes share
`VITE_IMAGE_TOOLKIT_B7_ENABLED`; B8 routes share
`VITE_IMAGE_TOOLKIT_B8_ENABLED`; B9 routes share
`VITE_IMAGE_TOOLKIT_B9_ENABLED`; B10 routes share
`VITE_IMAGE_TOOLKIT_B10_ENABLED`; B11 routes share
`VITE_IMAGE_TOOLKIT_B11_ENABLED`; B12 routes share
`VITE_IMAGE_TOOLKIT_B12_ENABLED`; B13 routes share `VITE_IMAGE_TOOLKIT_B13_ENABLED`; B14 routes share `VITE_IMAGE_TOOLKIT_B14_ENABLED`; B15 routes share `VITE_IMAGE_TOOLKIT_B15_ENABLED`; B16 routes share `VITE_IMAGE_TOOLKIT_B16_ENABLED`; B17 routes share `VITE_IMAGE_TOOLKIT_B17_ENABLED`; B18 routes share `VITE_IMAGE_TOOLKIT_B18_ENABLED`; B19 routes share `VITE_IMAGE_TOOLKIT_B19_ENABLED`; B20 routes share `VITE_IMAGE_TOOLKIT_B20_ENABLED`; B21 routes share `VITE_IMAGE_TOOLKIT_B21_ENABLED`; B22 routes share `VITE_IMAGE_TOOLKIT_B22_ENABLED`; B23 routes share `VITE_IMAGE_TOOLKIT_B23_ENABLED`; B24 routes share `VITE_IMAGE_TOOLKIT_B24_ENABLED`; B25 routes share `VITE_IMAGE_TOOLKIT_B25_ENABLED`; B26 routes share `VITE_IMAGE_TOOLKIT_B26_ENABLED`; B27 routes share `VITE_IMAGE_TOOLKIT_B27_ENABLED`; B28 routes share `VITE_IMAGE_TOOLKIT_B28_ENABLED`; B29 routes share `VITE_IMAGE_TOOLKIT_B29_ENABLED`; B30 routes share `VITE_IMAGE_TOOLKIT_B30_ENABLED`; B31 routes share `VITE_IMAGE_TOOLKIT_B31_ENABLED`; B32 routes share `VITE_IMAGE_TOOLKIT_B32_ENABLED`; B33 routes share `VITE_IMAGE_TOOLKIT_B33_ENABLED`; B34 routes share `VITE_IMAGE_TOOLKIT_B34_ENABLED`; B35 routes share `VITE_IMAGE_TOOLKIT_B35_ENABLED`; B36 routes share `VITE_IMAGE_TOOLKIT_B36_ENABLED`; B37 routes share `VITE_IMAGE_TOOLKIT_B37_ENABLED`.
Each of the 90 toolkit routes has its own lazy route/implementation chunk
(view + descriptor/process/schema, built from `tools/*` and `automation/schemas/*`);
visited routes load only their own chunk plus real shared dependencies
(`window-api` with the small shared `imageToolkit.*` copy, `useBatchWorkbench`, shared workbench
components and generic algorithms). Tool-specific copy is split into
`i18n/tools/<slug>.ts` and merged by that route view only (B28/B29/B30/B31/B32/B33/B34/B35/B36/B37 tools keep their local
`sub/<tool>/i18n.ts`), so unrelated dictionaries never enter a route closure. There is no shared all-tools barrel or
`toolkit-views` super-chunk. Vite `manifest: true` powers the static closure gate
and the frozen 100-tool capacity policy in
[`docs/BUNDLE-CAPACITY-100.md`](../../docs/BUNDLE-CAPACITY-100.md).

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure JPEG/EXIF parsing and rewriting (`exif.ts`), trim bounds (`trim.ts`), compact RGBA pixel diff (`diff.ts`), header size probe/report (`size-report.ts`), nine-grid geometry (`slice.ts`), colour-blind simulation (`colorblind.ts`), region masking (`mosaic.ts`), palette extraction/OKLCH (`palette.ts`), BlurHash encode/decode (`blurhash.ts`), ICC header/tag/container parsing (`icc.ts`), tolerance colour replacement (`replace.ts`), GIF/APNG compositing and thumbnails (`gif.ts`, `apng.ts`, `animation.ts`), EXIF IFD1 thumbnail extraction (`exif.ts`), RGB/luminance histograms (`histogram.ts`), watermark config/placement (`watermark.ts`), metadata diff/redaction (`metadata-compare.ts`), USM sharpen (`unsharp.ts`), chroma key (`chroma.ts`), EXIF date rename plan (`exif-rename.ts`), long-image ranges (`long-slice.ts`), RGB channel split (`rgb-split.ts`), magic-byte signature detection (`magic-detect.ts`), solid-background flatten (`flatten.ts`), nearest-neighbor upscale (`pixel-nearest.ts`), circle/rounded crop (`circle-crop.ts`), binary threshold/Otsu (`threshold.ts`), sRGB contrast (`contrast.ts`), JPEG Artist/Copyright writer/verifier (`exif.ts`), exact RGBA flip (`flip.ts`), tangent-space normal map (`normal-map.ts`), generic border padding (`border.ts`), Oklab duotone gradient map (`duotone.ts`), opaque alpha mask (`alpha-extract.ts`), reference colour offsets (`color-correct.ts`), PWA icon plan/manifest (`pwa-icons.ts`), blank detector (`blank-detect.ts`), blend modes (`blend-modes.ts`), sprite frame table/crop (`sprite-split.ts`), Laplacian blur analysis (`blur-detect.ts`), deterministic sprite packing (`sprite-pack.ts`), exposure markers/stats (`exposure-detect.ts`), calibrated planar measurement (`scale-measure.ts`), percentage rectangle crop (`percent-crop.ts`), channel merge (`channel-merge.ts`), arbitrary rotate/expand (`rotate-expand.ts`), mask coverage (`mask-coverage.ts`), fixed 3×3 median denoise (`median-denoise.ts`), grayscale alpha mask (`alpha-mask.ts`), global histogram equalization (`histogram-equalize.ts`), fixed 3×3 grayscale emboss (`emboss.ts`), 4-connected component labeling (`connected-components.ts`), Bayer/Floyd–Steinberg grayscale dithering (`dither.ts`), tiled clipped local contrast enhancement (`clahe.ts`), SHA-256 raw-byte exact dedupe (`sha256-dedupe.ts`), linear polar warp (`warp-polar.ts`), sRGB-to-CMYK ink channel separation (`cmyk-separation.ts`), batch browser decode availability classification (`damaged-detect.ts`), manual 8-bit levels LUT and real-input histogram (`levels.ts`), trusted-opaque-neighbor edge defringe (`defringe.ts`), same-scale grayscale NCC template matching (`template-match.ts`), Canny-style edge map (`edge-detect.ts`), alpha-derived drop shadow with expanded canvas (`alpha-shadow.ts`), uniform-window local SSIM map/mean (`ssim.ts`), perspective auto-detect and inverse homography (`perspective-straighten.ts`), three-input mask source-over (`mask-composite.ts`), block-mean perceptual hash grouping (`phash-group.ts`), responsive width planning/area resampling/HTML/MIME helpers (`responsive-pack.ts`), text-line projection skew estimator and affine warp (`deskew.ts`), per-channel posterization (`posterize.ts`), multi-page classic TIFF IFD encoder (`multipage-tiff.ts`), luminance-bucket oil paint (`oil-paint.ts`), expanded-canvas faded reflection (`reflection.ts`), print-layout PDF writer with xref/JPEG image objects (`images-to-pdf.ts`), alpha-only separable Gaussian feather with color propagation (`alpha-feather.ts`), Gaussian local adaptive threshold with Otsu comparison (`adaptive-threshold.ts`), strict classic TIFF IFD/strip decoder (`tiff-split.ts`), premultiplied linear motion blur (`motion-blur.ts`), color-dodge pencil sketch (`sketch.ts`), indexed PNG median-cut quantizer/encoder (`png-palette-quantize.ts`, `quantize.ts`, `png-encode.ts`), animated GIF89a/LZW encoder (`frames-to-gif.ts`), ruler-aligned pixel grid rasterizer (`pixel-grid.ts`), strict lossless PNG chunk/zlib/filter optimizer (`png-lossless-optimize.ts`), blurred-background contain/cover compositor (`blur-background.ts`), premultiplied separable Gaussian blur (`gaussian-blur.ts`), animated GIF timeline editor (`gif-edit.ts`), lattice contour tracer and safe SVG writer (`vector-trace.ts`), official-compatible ThumbHash codec (`thumbhash.ts`), strict static SVG parser/serializer (`svg-static.ts`), strict-subset SVG rasterizer (`svg-rasterize.ts`), safe SVG optimizer/idempotence-verifier (`svg-optimize.ts`), EXIF DateTimeOriginal date stamp composer (`date-stamp.ts`), restricted cancellable workers under `workers/`, stable errors and config normalization |
| `browser/` | Decode/encode via Canvas, file/ZIP download helpers, sequential pipelines |
| `composables/` | Shared batch queue, job snapshots, cancellation and versioned page-API host |
| `automation/` | Versioned page API (`window.*.v1`) and JSON-schema method descriptors |
| `components/` | Shared MCP / Agent API dialog |
| `i18n/` | Shared `imageToolkit.*` chrome (`i18n/shared.ts`) plus per-tool packed catalogs (`i18n/tools/<slug>.ts`, merged lazily by each route) covering `exifCleaner.*`, `trimBorders.*`, `imageDiff.*`, `sizeReport.*`, `slice.*`, `colorblind.*`, `mosaic.*`, `palette.*`, `blurhash.*`, `icc.*`, `replace.*`, `frames.*`, `thumb.*`, `hist.*`, `watermark.*`, `meta.*`, `usm.*`, `chroma.*`, `rename.*`, `longslice.*`, `rgbsplit.*`, `magic.*`, `flatten.*`, `pixel.*`, `crop.*`, `threshold.*`, `contrast.*`, `copyright.*`, `flip.*`, `normal.*`, `border.*`, `duotone.*`, `alpha.*`, `correct.*`, `pwa.*`, `blank.*`, `blend.*`, `sprite.*`, `blur.*`, `pack.*`, `exposure.*`, `scale.*`, `merge.*`, `rotate.*`, `dither.*`, `clahe.*`, `dedupe.*`, `polar.*`, `cmyk.*`, `damage.*`, `levels.*`, `defringe.*`, `match.*` copy in 8 languages; B28/B29/B30/B31/B32/B33/B34/B35/B36/B37 tool copy lives in each tool's `i18n.ts` |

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
- **Metadata compare (B6).** Two JPEG/PNG/WebP files (≤32 MB each) compared field by
  field into a local JSON diff: container fields, JPEG EXIF tags/flags (incl. serial
  tags), GPS coordinates and ICC header fields. GPS and serial fields are hidden as
  `[hidden]` by default; only an explicit `revealSensitive: true` shows values. ICC
  parsing reuses the local lenient parser; no remote reads/writes.
- **USM sharpen (B6).** Independent pure-math unsharp mask: Gaussian σ radius 1–12 px
  (±3σ kernel, edge clamp), amount 0–300%, threshold 0–255 (max-channel diff).
  Alpha-weighted normalized blur avoids transparent-neighbour bleed; alpha preserved,
  alpha=0 skipped; yields between row batches for cancellation. Limits: 32 MB / 4096 px
  / 2 MP / 80M estimated operations; sanitized PNG output.
- **Chroma key (B6).** Manual key colour sampling from a local preview canvas (plus
  hex/color input), sRGB Euclidean tolerance 0–100%, edge modes `hard`, `soft`
  (alpha ramp by softness) and `despill` (key-direction projection removal on soft
  edge pixels). Outputs real-alpha flattened sanitized PNG; keyed pixels zeroed. Not
  AI cutout and not RGB recolouring.
- **EXIF batch rename (B7).** JPEG only (≤50 files, 32 MB each, 200 MB total); copies
  only inside a ZIP, originals untouched. Resolves DateTimeOriginal → digitized →
  modified → file mtime; offsets paired with OffsetTime*; missing offsets labelled
  `-local`, mtime fallback prefixed `mtime-`, invalid dates skipped; deterministic
  sort and `-2`/`-3` collision suffixes; sanitized names retain extensions.
- **Long image slicer (B7).** Full-width consecutive ranges at target height 64–4096 px
  with exact tail; PNG/JPEG output, per-slice downloads and ZIP. Limits: 64 MB file,
  16384 px edge / 24 MP input, ≤50 slices, each slice ≤8192 px edge and 16,777,216
  pixels; cancellation at slice boundaries; sanitized PNGs.
- **RGB channel split (B7).** Three grayscale RGBA PNGs (`R=G=B=channel`) split from
  the source; source alpha copied unchanged per pixel (transparent stays 0, partial
  alpha preserved); sanitized individual PNGs plus ZIP; never changes colour/alpha.
- **Magic-byte signature detection (B8).** Reads only the first 4096 bytes (never
  executes/previews/decodes); matches PNG/JPEG/GIF/WebP/BMP/TIFF/ICO/AVIF/HEIF
  signatures, flags extension/MIME mismatches, reports unknown conservatively and
  states header-only checks do not prove integrity or safety. Limits: 64 MB file.
- **Flatten on solid background (B8).** Per-pixel source-over alpha blend onto a
  chosen hex colour; output alpha is always 255; exports sanitized PNG or JPEG
  (quality 0.92); independent of avatar templates and chroma key. Shared 64 MB /
  8192 px / 16.7 MP limits.
- **Pixel-art nearest-neighbor upscale (B8).** Explicit integer factor 2–16; each
  source pixel copied into an exact factor×factor block with alpha preserved;
  sanitized PNG output; output edge ≤8192 px and pixels ≤16,777,216.
- **Circle/rounded crop (B9).** Square crop (`side = min(width, height)`) with
  explicit X/Y position (0–100% of available pan range) and radius 0–50% for rounded
  (circle fixed 50%); true transparent PNG, alpha preserved, sanitized output; not an
  avatar template. Limits: 64 MB / 8192 px / 16.7 MP.
- **Black/white threshold (B9).** True binary RGB 0/255 pixels; manual threshold
  0–255 or Otsu maximizing between-class variance of Rec.709 luma; alpha preserved;
  fully transparent pixels stay transparent and are excluded from Otsu. Sanitized PNG.
- **Colour picker & contrast (B9).** Click-sample text and background colours;
  transparent samples composite over an explicit backdrop; WCAG 2.x sRGB relative
  luminance ratio with normal (AA 4.5 / AAA 7) and large (AA 3 / AAA 4.5) thresholds;
  copy hex/ratio. No image output; limits 64 MB / 8192 px / 16.7 MP.
- **EXIF Artist/Copyright writer (B10).** JPEG only (≤64 MB); writes only non-empty
  Artist/Copyright (≤256 chars, UTF-8), appends a new IFD0 and keeps every original
  TIFF byte/offset (GPS, EXIF sub-IFDs, IFD1 thumbnail, XMP, ICC, comments) and JPEG
  scan data unchanged without re-encoding; reads back the output bytes to verify tags,
  GPS, other metadata and non-EXIF bytes; rejects non-JPEG, corrupt EXIF, empty config
  and APP1 > 65533 bytes. Not a privacy cleaner or metadata viewer.
- **Batch flip/mirror (B10).** Up to 20 rasters (≤64 MB, ≤8192 px edge, ≤16.7 MP);
  horizontal, vertical or both axes with exact RGBA/alpha copy (`dx = w-1-x`,
  `dy = h-1-y`); sanitized PNG `*-flip.png` per image plus ZIP; directions are options
  of one tool, not separate tools.
- **Normal map generator (B10).** One raster height map (≤64 MB / 8192 px / 16.7 MP);
  height = Rec.709 luma (alpha ignored); strength 1–20 (default 5), boundary
  clamp/wrap, green OpenGL (Y up) or DirectX (Y down); central differences
  `dx=(hR-hL)*strength`, `dy=(hD-hU)*strength`, `normalize(-dx, ±dy, 1)`; flat
  height yields `(128,128,255)`; opaque sanitized PNG `*-normal.png`; not a generic
  filter or edge detector.
- **Sprite sheet packer (B14).** 1–20 local rasters (≤64 MB each, ≤8192 px edge /
  16.7 MP each); `maxWidth` 4–8192 (default 2048), `padding` 0–16 px (default 0).
  Deterministic shelf packing ordered by height desc, width desc, input index; safe
  ASCII basenames with deterministic `-2`/`-3` duplicate suffixes; transparent gaps;
  output ZIP has only root `atlas.png` + `atlas.json` (`{"frames":[{"name","x","y","w","h"}]}`)
  compatible with `sprite-split` for pixel round-trips; atlas limit 8192 px edge /
  16,777,216 pixels. Not sprite splitting or collage.
- **Over/under exposure detector (B14).** One raster (≤64 MB); thresholds `low` 5 /
  `high` 250 (0–255, `low < high`); Rec.709 rounded luma; `alpha=0` ignored and
  transparent preserved, `alpha>0` visible (partial counted separately); visible
  highlights `luma >= high` marked opaque `#ff0000`, shadows `luma <= low` opaque
  `#0000ff`, normal visible pixels copied unchanged; marked sanitized PNG
  `*-exposure.png` plus UI-downloaded `exposure-report.json` stats. Not a histogram
  or black/white threshold.
- **Calibrated planar scale measure (B14).** One raster (≤64 MB); reference line in
  natural image pixels + positive `unitLength` + letters-only unit (1–8 chars) and
  1–20 measurement segments; `unitsPerPixel = unitLength / hypot(dx,dy)`; Euclidean
  segment lengths rounded to 6 decimals; zero-length lines, invalid unit/unitLength
  and missing segments fail `SCALE-1011`, out-of-bounds lines `SCALE-1009`;
  `*-scale.json` report states `deviceIndependent: true` and planar-only assumption.
  CSS zoom/device pixels never affect values; no perspective or non-planar correction.
- **Percent rectangle crop (B15).** One raster; explicit `{x,y,width,height}` percentages
  (default 0/0/100/100); both edges use `Math.round` then clamp to image bounds; zero/negative
  size rejected `CROP-1007`; tiny rectangles expand to the 1×1 px minimum; percentages are
  independent of CSS zoom/viewport/device pixels; sanitized PNG `*-cropped.png` with exact
  `rect` metadata and alpha preserved; opaque pixels exact, while browser PNG premultiplication may
  round semi-transparent/hidden RGB in the encoded output (no hidden-RGB lossless claim). Not presets, centered crop or circle crop.
- **Channel merge (B15).** Exactly 3 rasters R/G/B (or 4 with alpha enabled) in fixed order;
  differential/identical dimensions required or `MERGE-1005` (no crop/pad); each channel uses
  rounded Rec.709 luma (grayscale copied exactly, source alpha ignored); output PNG alpha is
  255 for 3 inputs or the fourth source's luma for 4 inputs; transparent/partial/opaque counts
  reported; sanitized PNG `*-merged.png`. Core computes all RGB channels even for alpha=0, but
  browser Canvas/PNG premultiplication may discard hidden RGB there and round semi-transparent
  RGB (no hidden-RGB lossless claim). Reverse direction of `rgb-split`; no extra split count.
- **Arbitrary rotate & expand (B16).** One raster (≤64 MB / 8192 px / 16.7 MP); finite
  clockwise-positive angle (negative counterclockwise); output is the tight bounding box
  of the rotated image (ceil dimensions, minimum 1×1, ≤8192 px / 16,777,216 px or
  `ROTATE-1004`); nearest-neighbor inverse pixel-center mapping; 0°/90°/180°/270° exact
  integer copies preserving RGBA; expanded corners transparent; sanitized PNG
  `*-rotated.png` with source/output dimensions, angle, mapped/background pixel counts.
  Not mirror/flip, crop, resize, deskew or perspective correction.
- **Mask coverage statistics (B17).** Read-only one-raster alpha analysis (≤64 MB / 8192 px / 16.7 MP):
  `alpha=0` transparent, `1..254` semi-transparent, `255` opaque, sources without
  alpha decoded as fully opaque; exact transparent/semi/opaque and nonzero counts plus
  0–1 ratios; tight nonzero-alpha `boundingBox` `{x,y,width,height}` or `null` for
  all-transparent; stable sanitized JSON report `*-mask-coverage.json`. Does not write
  a grayscale alpha mask (`alpha-extract`), classify blank frames or mark exposure.
- **Median denoise (B18).** Fixed 3×3 (radius 1) median filter; file ≤64 MB,
  edge ≤4096 px, pixels ≤2,000,000, operations `width×height×9` ≤18,000,000
  (`MEDIAN-1004`); replicated/clamped borders; alpha output median over all 9 samples,
  RGB medians only over `alpha>0` neighbors with output `alpha=0` RGB cleared to 0
  (hidden transparent RGB never leaks); even RGB sample counts average middle two with
  `Math.round`; cancellable row yields (`MEDIAN-9001`); metadata-stripped PNG
  `*-denoised.png`; not Gaussian blur, sharpening, AI beauty or quality diagnosis.
- **Apply grayscale alpha mask (B19).** Two same-size rasters in order base then
  grayscale mask (each ≤64 MB / 8192 px / 16.7 MP; mismatch `ALPHAMASK-1005`, no
  resize/pad/crop); mask luma rounded Rec.709 (`round(0.2126R+0.7152G+0.0722B)`),
  mask alpha 0 yields mask 0, else `M = round(L*maskAlpha/255)`, output
  `A = round(baseAlpha*M/255)`; base alpha 0 never resurrected; output alpha 0
  clears RGB to 0; metadata-stripped transparent PNG `*-alpha-mask.png`; cancellable
  row yields. Not `alpha-extract` (#61), `mask-coverage` (#93), `chroma-key` (#63) or
  three-image background composite (#68).
- **Global histogram equalization (B20).** One raster (≤64 MB / 8192 px / 16.7 MP, 2 passes ≤33,554,432 operations; larger fails `HISTEQ-1004`);
  rounded Rec.709 luma (`round(0.2126R+0.7152G+0.0722B)`), 256-bin histogram over
  `alpha>0` pixels only (semi-transparent included once, not alpha-weighted; `alpha=0`
  hidden RGB excluded and cleared to `[0,0,0,0]`); OpenCV-style CDF LUT with lowest
  non-empty bin anchored to 0 and `scale=255/(N-hist[low])`, fixed JS `Math.round`
  half-up; single luma outputs unchanged gray `v` with alpha preserved and no division;
  all-transparent stays transparent black; output gray RGB repeated, alpha kept;
  metadata-stripped PNG `*-equalized.png`; row-yield cancellation `HISTEQ-9001`;
  not histogram stats (#49), binary threshold (#37), simple brightness/contrast,
  duotone/color-correct or CLAHE (#43).
- **Emboss filter (B21).** One raster (≤64 MB / 8192 px edge / 4,000,000 pixels /
  36,000,000 operations; larger fails `EMBOSS-1004`); rounded Rec.709 luma
  (`round(0.2126R+0.7152G+0.0722B)`); fixed 3×3 directional kernel
  `[-2,-1,0; -1,0,1; 0,1,2]` center `(1,1)`, sum 0; `V = clamp(128 + ΣK*neighbor,
  0, 255)` giving neutral gray 128 on uniform blocks and paired bright/dark edges;
  clamp-to-edge outside bounds; transparent (`alpha=0`) neighbors ignore hidden RGB
  and use center luma; semi-transparent/visible neighbors contribute luma, output keeps
  input alpha, output alpha 0 clears hidden RGB to `[0,0,0,0]`; gray RGB repeated;
  metadata-stripped PNG `*-embossed.png`; row-yield cancellation `EMBOSS-9001`; not
  USM (#55), Canny edge map (#56), normal map (#77) or a preview-only filter.
- **Connected components (B22).** One raster (≤64 MB / 8192 px edge / 4,000,000 pixels /
  ≤50,000 provisional labels; larger fails `CC-1004`, no truncation); explicit threshold
  0–255 (default 128); foreground iff `alpha>0` and rounded Rec.709 luma
  (`round(0.2126R+0.7152G+0.0722B)`) `>= threshold`; `alpha=0` background ignores hidden
  RGB, semi-transparent participates fully by unweighted luma; fixed 4-connectivity via
  row-major union-find, stable IDs `1..K` in first-pixel order; report per component
  `id/pixels/left/top/width/height`; transparent-background PNG with opaque unique
  pseudo-color `RGB=(id*0x9E3779B1) mod 2^24` (`*-labeled.png`) plus full JSON
  `*-components.json` (no truncation); row-yield cancellation `CC-9001`; not color
  segmentation, object detection, #37 binary threshold, #93 whole-mask coverage or a
  preview-only colored filter.
- **Dither (B23).** One raster (≤64 MB / 8192 px edge / 4,000,000 pixels; larger fails `DITHER-1004`);
  unified rounded grayscale palettes 2 [0,255] / 4 [0,85,170,255] / 8
  [0,36,73,109,146,182,219,255]; luma rounded Rec.709. Bayer uses fixed 4×4
  row-major matrix `[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]`, top-left origin, offset
  `(M+0.5)/16 - 0.5`, fixed spread `255/(levels-1)`; Floyd–Steinberg scans
  left-to-right/top-to-bottom with 7/16 right, 3/16 down-left, 5/16 down, 1/16
  down-right and two bounded Float32 row buffers; preserve input Alpha, alpha=0
  outputs `[0,0,0,0]`, hidden RGB ignored and never receives error; semi-transparent
  pixels use unweighted luma; metadata-stripped PNG `*-dithered.png`; row yields and
  `DITHER-9001` cancellation; not binary threshold (#37), preview CSS filter, or
  palette extraction/CSS tool (#48).
- **CLAHE local contrast (B24).** One raster (≤64 MB / 8192 px edge / 4,000,000 pixels /
  32,000,000 operations; larger fails `CLAHE-1004`); clipLimit 1–10 (default 2) and
  square tile grid 2–16 (default 8); rounded Rec.709 luma; output true grayscale PNG
  with alpha preserved, alpha=0 excluded from statistics and RGB cleared; tile
  width/height `ceil(size/tiles)` with reflect-101 padding; per-tile clipped 256-bin
  histogram, `cap=max(1,floor(clipLimit*N/256))`, deterministic excess batch + strided
  residual redistribution, per-tile CDF LUT `round(cum*255/N)`, empty/uniform tile
  identity LUT, bilinear interpolation between clamped adjacent tile centers; yields
  every 8 tiles / 16 rows and `CLAHE-9001` cancellation; distinct from #42 global
  equalization, display histogram and Color Tone sliders.
- **Exact duplicate dedupe (B25).** Up to 20 rasters (JPEG/PNG/GIF/WebP/BMP/AVIF, 64 MB each, 300 MB total;
  larger fails `SHA256-1004`); magic-header signature validation rejects unsupported or unrecognised headers (`SHA256-1003`) and is not full image decode/validity verification;
  native WebCrypto SHA-256 only (unavailable/read/encode fails `SHA256-1002`, never FNV fallback); files are
  hashed as raw bytes, never decoded/re-encoded, modified or deleted; a `size:sha256` index is followed by
  64 KiB chunk raw-byte equality confirmation before grouping; selection order and local entry IDs are preserved
  (including same-name duplicate selections and same-name/same-size different bytes); duplicate groups/g1 ids,
  member roles original/duplicate, per-file SHA-256/bytes, and explainable savings
  `sum((count-1)*bytes) over duplicateGroups`; local JSON report + formula-injection-safe CSV
  (`role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes`);
  64 KiB yields between files/chunks and `SHA256-9001` cancellation; not visual similarity, rename, pixel diff,
  perceptual hash or collage internal FNV content hash.
- **Canny edge detector (B28).** One raster (≤64 MiB / 4096 px edge / 4,000,000 pixels / 128M operations; larger fails `EDGE-1004`); `alpha=0` gray 0 without reading hidden RGB, otherwise rounded Rec.709 luma; fixed separable radius-3 binomial `[1,6,15,20,15,6,1]/64` with clamp edges; interior 3×3 Sobel magnitude in 8-bit gradient units; 4-direction NMS keeping `mag>0 ≥` both neighbors; integer thresholds 0–255 with `low≤high` default 30/90; 8-connected hysteresis from strong pixels; outer 1-px border 0 and `<3` px images all black; opaque 0/255 PNG; yields and `EDGE-9001` cancellation; distinct from emboss/sharpen/defringe.
- **Alpha drop shadow (B28).** One raster (≤64 MiB; source and output ≤4096 px / 4,000,000 px / 200M operations, `SHADOW-1004`); config `color` `#rrggbb`, opacity 0–100, signed integer offsets ±1024, blur radius 0–10; only real alpha is shifted and hidden RGB never read; canvas padded by blur radius and signed offset overflow; separable Pascal/binomial `C(2r,k)/2^(2r)` zero-padded blur; `shadowAlpha=round(blurred×opacity/100)`; original composited on top via straight-alpha source-over and `alpha=0` cleared to `(0,0,0,0)`; sanitized PNG; yields and `SHADOW-9001` cancellation.
- **SSIM similarity (B28).** Exactly two equal-size rasters A then B (≤64 MiB each, ≤4096 px, ≤1,000,000 px, ≤200M operations; mismatch `SSIM-1005`, count `SSIM-1006`); flatten over opaque `background` (`alpha=0` uses background and never reads hidden RGB), rounded Rec.709 luma; uniform odd window 3–15 (default 7) with reflect-101 borders including images smaller than the window; population means/variances/covariance; SSIM clamp [-1,1] with `C1=6.5025`, `C2=58.5225`; full-size map, arithmetic mean and min/max; opaque gray visualization PNG + full float map verification JSON; yields and `SSIM-9001` cancellation; not a pixel-difference map or quality guarantee.
- **PNG palette quantization (B34, #22).** One raster (≤64 MiB / 4096 px edge / 4,000,000 pixels / 128M operations / 64 MiB output; larger fails `QUANT-1004`); config `colors` integer 2–256 (default 64) and `transparency` `keep`/`binary`/`flatten` (`QUANT-1001`); independent deterministic 4-bit RGBA median-cut palette (≤ requested entries), nearest palette mapping without dithering; real indexed PNG IHDR colorType=3 bitDepth=8, PLTE, optional tRNS, IDAT filter 0 via existing fflate, no metadata/text chunks; keep writes RGBA palette/tRNS with alpha=0 normalized transparent black, binary maps alpha<128 to reserved transparent index 0 (opaque alpha≥128 straight RGB), flatten composites over opaque white; lossy preview report with paletteEntries/meanAbsError/maxAbsError; re-encode in restricted cancellable module Worker terminated on success/error/cancel/timeout; distinct from levels/posterize and palette CSS extraction.
- **Image sequence to GIF (B34, #73).** 2–60 equal-dimension ordered rasters in picker selection order (≤64 MiB each; ≤2048 px edge / 1,000,000 px per frame / 8,000,000 total pixels / 128M operations / 64 MiB output; mismatch `GIFSEQ-1005`, <2 frames `GIFSEQ-1006`); config `delayMs` 10–10000 stored as centiseconds `max(1, round(delayMs/10))`, `loop` 0–65535 (NETSCAPE2.0, 0=forever), `transparent` boolean and `background` `#rrggbb`; transparent mode alpha<128 transparent index while alpha≥128 straight RGB opaque, otherwise explicit background composite; full-canvas frames with disposal 2 and per-frame local palettes (≤256, independent median-cut) avoid ghosting; independent pure-TypeScript GIF89a LZW encoder (clear/EOI, code-size growth and dictionary reset, sub-blocks ≤255); re-encode in restricted cancellable module Worker; not GIF frame extraction/splitting.
- **Pixel grid preview (B34, #82).** One raster (≤64 MiB; source ≤4096 px edge / 4,000,000 pixels); config `scale` 4–64 px/cell (default 16) and `labelEvery` 1–16 (default 1); output `(28+sourceWidth×scale) × (28+sourceHeight×scale)` with 28 px top/left rulers, source pixels aligned at `(28+x×scale, 28+y×scale)`, deterministic light checkerboard under alpha (hidden alpha=0 RGB ignored), grid boundary lines and stronger major lines every `labelEvery`, 5×7 bitmap digit coordinate labels, opaque RGBA PNG (colorType 6) with no metadata; output ≤4096 px edge / 4,000,000 px / 128M operations / 64 MiB (`PGRID-1004`); interactive preview maps pointer to original source x,y and RGBA; render/PNG encode in restricted cancellable module Worker; distinct from plain nearest-neighbor upscale and nine-grid slicing.
- **PNG lossless optimizer (B35, #21).** One static non-interlaced 8-bit RGB/RGBA PNG (≤64 MiB input/output / 4096 px edge / 4,000,000 pixels / 20 MiB decompressed / 128M operations; larger fails `PNGOPT-1004`); strict signature/chunk type/length/order/CRC32 validation and bounded zlib inflate with header/Adler-32 checks; rejects APNG (`acTL`/`fcTL`/`fdAT`), indexed/grayscale/other bit depths/interlaced/unknown critical chunks (`PNGOPT-1003`); unfilters all five PNG filters, chooses adaptive or fixed 0–4 filtering, recompresses IDAT with existing fflate level 9, preserves every non-IDAT chunk byte-for-byte in order (metadata preserved with privacy reminder); hidden RGB at alpha=0 stays exact; if not smaller returns the exact original bytes (`optimized:false`); recompression in restricted cancellable module Worker; not Canvas re-encoding or palette quantization.
- **Blurred background canvas (B35, #35).** One raster (≤64 MiB; source ≤4096 px edge / 4,000,000 pixels); config `width`/`height` integer 1–4096 (default 1080×1080, target ≤4,000,000 px), `blurRadius` integer 0–64 (default 16), `background` `#rrggbb` (default `#ffffff`); background layer flattened over explicit opaque colour (alpha=0 ignores hidden RGB), cover-scaled/cropped centered with bilinear sampling, then separable Gaussian blur with sigma `max(0.5, radius/2)` and replicate borders; foreground layer complete sharp source contain-scaled, centered by floor offsets, premultiplied bilinear sampling, never cropped/blurred; composited source-over over opaque blurred background (output alpha 255); operations `targetPixels×(2×(2×radius+1)+16)+sourcePixels×2 ≤128,000,000`; restricted cancellable module Worker; not a plain solid/transparent contain pad.
- **Gaussian blur (B35, #52).** One raster (≤64 MiB; source ≤4096 px edge / 4,000,000 pixels / 128M operations); config `sigma` 0.1–16 (default 2), `radius` integer 1–32 (default 6), `boundary` `clamp`/`reflect`/`wrap` (default `clamp`); full-canvas separable convolution with normalized symmetric `exp(-k²/(2σ²))` kernel over `-radius..radius`; premultiplied RGBA prevents hidden-RGB bleed; output un-premultiplied, rounded and clamped, alpha=0 clears RGB; horizontal then vertical pass with explicit clamp replicate / reflect-101 / periodic boundaries; restricted cancellable module Worker; not directional motion blur, sharpening or median denoise.
- **GIF timeline editor (B36, #74).** One real animated GIF87a/GIF89a (≤32 MiB input, 2–100 frames, ≤2048 px edge, ≤1,000,000 px per frame, ≤8,000,000 total px; corrupt/single-frame `GIFEDIT-1002`); local/global palettes, partial frame rectangles, transparency, interlace and disposal 0–3 composited to full canvas frames; 1-based inclusive `startFrame..endFrame` (0=last) → optional `reverse` → `frameStep` decimation keeping 0,step,…; at least 2 output frames; `speed` 0.25–4 scales delay to `clamp(round(originalMs/speed/10),1,65535)` cs; `loop` 0–65535 written as NETSCAPE2.0; output GIF89a full-canvas local-palette frames, disposal 2, reserved transparent index 0 when any composited alpha<128, deterministic median-cut ≤256 entries, pure-TypeScript LZW; ≤64 MiB output / 128M operations; restricted cancellable Worker; not frame extraction or static sequence composition.
- **Raster to SVG vector trace (B36, #79).** One raster (≤64 MiB; ≤2048 px edge / ≤1,000,000 px); config `colors` integer 2–32 (opaque layers, transparent not counted), `simplify` 0–8 px (default 0.5), `minArea` integer 0–1024 px² (default 1); alpha<128 transparent without reading hidden RGB; deterministic median-cut colour layers; integer-lattice 4-connected boundary tracing with right-turn saddle resolution producing closed loops including holes; collinear removal then closed-loop perpendicular-distance simplification (minimum 3 vertices); loops below minArea dropped; each colour becomes one evenodd `<path>` with self-generated integer coordinates only; no scripts/links/images/per-pixel rects/edge map/metadata; limits 4096 loops / 500,000 edges / 200,000 nodes / 64M operations / 4 MiB SVG; restricted cancellable Worker.
- **Strict static SVG rasterizer (B37, #16).** One SVG ≤2 MiB limited to `svg/g/path/rect/circle/ellipse/line/polyline/polygon` (title/desc/metadata and comments ignored); rejects scripts/events/links/CSS/images/animation/DTD/entities/unknown namespaces/transform; viewBox aspect preserved; config `width` 1–4096 (default 512), `scale` 0.1–8 (default 1, output width `round(width×scale)`), `background` transparent or `#rgb/#rrggbb`; fills with nonzero/evenodd holes, strokes, fill/stroke/group opacity, full `M/L/H/V/C/S/Q/T/A/Z` paths; 4×4 supersampled straight-alpha source-over, metadata-free RGBA PNG; limits 4096 px edge / 8 MP / 200M sample ops / 5000 nodes / 100k commands / 500k coords; restricted cancellable Worker.
- **SVG optimizer and cleaner (B37, #17).** One SVG ≤2 MiB same strict subset; config `precision` integer 0–4 (default 3); removes metadata/comments/default paint attributes/empty groups/no-op shapes, flattens opacity-1 groups (keeps opacity<1 groups), canonicalizes paths to absolute `M/L/C/Q/A/Z`, rounds numbers and emits compact whitelist XML ≤4 MiB; verifies byte-identical idempotence and rasterized pixel equivalence (fail-closed `SVGOPT-1002`); restricted cancellable Worker.
- **Photo date stamp (B37, #71).** 1–20 JPEGs (≤64 MiB each / 4096 px / 4 MP); reads only real EXIF `DateTimeOriginal` with strict `YYYY:MM:DD HH:MM:SS` calendar validation (no CreateDate/DateTime/mtime/timezone guessing); missing/invalid dates require valid `manualDate` + explicit `confirmManualDate` (`DATESTAMP-1008`); applies EXIF Orientation 1–8; renders `YYYY-MM-DD` with 3×5 bitmap font + black outline, config position/fontSize 8–128/color/opacity 10–100/quality 50–100; strips all metadata via JPEG re-encode + segment filtering; unique names, per-file download and ZIP; restricted cancellable Worker.
- **ThumbHash placeholder generator (B36, #81).** One raster (≤64 MiB; ≤4096 px edge / ≤4,000,000 px); transparent alpha-aware area averaging down to ≤100 px longest edge without upscaling; independent official-compatible 0.1.1 binary/DCT ThumbHash encode (5/6-byte header + 4-bit AC nibbles, 5/35-byte bounds, alpha flag and 5×5 alpha channel when average alpha<1); decode to 32px-long-edge placeholder RGBA; strict Base64/expected-length validation; preview PNG via core PNG encoder plus Base64 TXT/JSON downloads; 128M operations; restricted cancellable Worker; not BlurHash renamed.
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
  watermark: up to 20 images, logo ≤ 16 MB, text ≤ 200 chars; metadata compare:
  exactly 2 JPEG/PNG/WebP (32 MB each); unsharp mask: 1 image (32 MB / 4096 px /
  2 MP / 80M operations); chroma key: 1 image (64 MB); exif rename: up to 50 JPEGs
  (32 MB each / 200 MB total); long image: 1 image (64 MB / 16384 px edge / 24 MP /
  ≤50 slices); RGB split: 1 image (64 MB / 8192 px / 16.7 MP); magic detect: 1
  file (64 MB, reads 4096-byte header); flatten: 1 image (64 MB); pixel nearest:
  1 image (64 MB, integer factor 2–16, output ≤8192 px / 16.7 MP); circle crop:
  1 image (64 MB); threshold: 1 image (64 MB); colour contrast: 1 image (64 MB,
  click sampling, no file output); EXIF copyright: 1 JPEG (64 MB, only Artist/Copyright);
  batch flip: up to 20 images (64 MB each); normal map: 1 image (64 MB); blend modes: exactly 2 images (64 MB each, base then top); sprite split: 1 sheet + 1–128 frames (64 MB, 64M total cropped pixels); blur detector: up to 20 images (64 MB each, 256px analysis scale); sprite pack: 1–20 images (64 MB each, atlas ≤8192 px / 16.7 MP, maxWidth 4–8192, padding 0–16); exposure detector: 1 image (64 MB, thresholds 0–255); scale measure: 1 image (64 MB, 1–20 segments, planar only). percent crop: 1 image (64 MB, percentage rect, min 1×1 px); channel merge: 3 or 4 same-size images (64 MB each, R/G/B (or A) luma → PNG). rotate expand: 1 image (64 MB, rotated canvas ≤8192 px / 16,777,216 px, transparent background, nearest-neighbor); mask coverage: 1 image (64 MB, read-only alpha counts/ratios and nonzero bounding box JSON); median denoise: 1 image (64 MB, 4096 px / 2 MP / 18M operations, fixed 3×3 median PNG); alpha mask: 2 same-size images (64 MB each, 8192 px / 16.7 MP each, alpha multiply PNG); histogram equalize: 1 image (64 MB, 8192 px / 16.7 MP, 2 passes / 33,554,432 operations, gray CDF PNG); emboss: 1 image (64 MB, 8192 px / 4 MP / 36M operations, fixed 3×3 grayscale PNG); connected components: 1 image (64 MB, 8192 px / 4 MP / 50,000 labels, 4-connected pseudo-color PNG + JSON stats); dither: 1 image (64 MB, 8192 px / 4 MP, Bayer/Floyd–Steinberg, 2/4/8 gray levels, two-row buffer PNG); CLAHE: 1 image (64 MB, 8192 px / 4 MP / 32M operations, clipLimit 1–10, tile grid 2–16, grayscale PNG); SHA-256 exact dedupe: up to 20 images (64 MB each, 300 MB total, native WebCrypto SHA-256 + 64 KiB chunk byte compare, JSON/CSV manifests). png palette quantize: 1 image (64 MB, 4096 px / 4 MP / 2–256 colors / keep,binary,flatten transparency / 128M operations / 64 MiB output, real indexed PNG colorType 3 + PLTE/tRNS, cancellable Worker); frames to gif: 2–60 equal-size images (64 MB each, 2048 px / 1 MP per frame / 8 MP total / 128M operations / 64 MiB output, delay 10–10000 ms, loop 0–65535, transparent or explicit background, disposal 2, local palettes, cancellable Worker); pixel grid: 1 image (64 MB, source 4096 px / 4 MP, scale 4–64, labelEvery 1–16, output 4096 px / 4 MP / 128M operations / 64 MiB, ruler-aligned grid RGBA PNG + interactive source x,y/RGBA inspector, cancellable Worker). png lossless optimize: 1 static non-interlaced 8-bit RGB/RGBA PNG (64 MB input/output, 4096 px / 4 MP / 20 MiB decompressed / 128M operations, strict chunks/CRC/zlib/Adler-32, filter reselection + fflate recompression, all non-IDAT metadata preserved byte-for-byte with privacy reminder, original bytes returned if not smaller, cancellable Worker); blur background: 1 image (64 MB, source/target 4096 px / 4 MP, width/height 1–4096 default 1080×1080, blurRadius 0–64, explicit #rrggbb, contain sharp foreground over cover blurred background, 128M operations, cancellable Worker); gaussian blur: 1 image (64 MB, 4096 px / 4 MP / 128M operations, sigma 0.1–16, radius 1–32, clamp/reflect/wrap, premultiplied alpha, cancellable Worker); gif edit: 1 animated GIF (32 MB input / 64 MB output, 2–100 frames, 2048 px / 1 MP per frame / 8 MP total, trim/reverse/speed 0.25–4/frameStep 1–10/loop 0–65535, full frame compositing, cancellable Worker); vector trace: 1 image (64 MB, 2048 px / 1 MP, colors 2–32, simplify 0–8, minArea 0–1024, 4096 loops / 500k edges / 200k nodes / 64M ops / 4 MiB SVG, cancellable Worker); thumbhash: 1 image (64 MB, 4096 px / 4 MP, ≤100 px alpha-aware area sample, official-compatible codec, 5–35 byte hash, 32 px preview PNG + Base64/JSON, cancellable Worker); svg rasterize: 1 SVG (2 MiB, 4096 px / 8 MP, width 1–4096 × scale 0.1–8, transparent or hex background, 200M sample ops, cancellable Worker); svg optimize: 1 SVG (2 MiB input / 4 MiB output, precision 0–4, idempotent + render equivalent, cancellable Worker); date stamp: 1–20 JPEGs (64 MB each, 4096 px / 4 MP, real EXIF DateTimeOriginal or confirmed manual date, orientation, metadata stripped, unique names + ZIP, cancellable Worker).
- All thirty batches deliberately use compact first-party implementations (EXIF
  parser/rewriter/thumbnail extractor, RGBA diff, masking, palette and BlurHash codecs,
  histogram, Canvas watermark compositor, metadata diff, USM core, chroma key, EXIF
  rename planner, long-image ranges, RGB channel splitter, magic-byte detector,
  flatten compositor, nearest-neighbor upscaler, circle/rounded mask, Otsu threshold,
  sRGB contrast, JPEG copyright writer/verifier, exact flip, tangent-space normal map)
  to stay inside the frozen 380 kB gzip JS budget. Upstream candidates and their pinned licenses are recorded in
  `docs/open-source-image-tools-catalog.json` and distinguished from the independent
  implementations in `docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md` and each tool's README;
  no upstream code was copied and none is imported at runtime.

## Tests

```bash
npx vitest run sub/image-toolkit
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

Playwright runs use the global capture-safety config (`playwright.config.ts`): headless, no automatic trace/screenshot/video, legacy Chromium screenshot path, and visual baselines only through `npm run test:visual`; see `sub/README.md` / `tests/e2e/helpers/capture-safety.ts`. Playwright/Vitest global setup also run the platform-aware memory preflight (`npm run check:memory`, threshold `TEST_MIN_AVAILABLE_MEMORY_MIB`, default 1536 MiB) so low-memory failures are reported as environment preconditions instead of product regressions (`tests/e2e/helpers/system-memory.ts`).

Public automation contracts live in each tool's `MCP.md`.
