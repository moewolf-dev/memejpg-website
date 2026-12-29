# Image Dithering (`/tools/dither`)

Dither one raster to a small rounded grayscale palette with Bayer ordered dithering or Floyd–Steinberg error diffusion and download a real transparent PNG.

## What it does

- Choose **one** raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels; larger fails `DITHER-1004`).
- Two modes on one tool (not separate catalogue items):
  - `bayer`: fixed 4×4 Bayer matrix in row-major order `[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]`, origin top-left `(0,0)`, matrix index `(y & 3) * 4 + (x & 3)`, normalized offset `(M + 0.5) / 16 - 0.5`, fixed spread `255 / (levels - 1)`; per-pixel `Q(luma + offset * spread)` with no state.
  - `floyd-steinberg`: deterministic left-to-right, top-to-bottom scan; error = adjusted − quantized; weights right `7/16`, down-left `3/16`, down `5/16`, down-right `1/16`; two bounded Float32 row buffers only (no full-image error buffer); boundaries drop out-of-range terms.
- Unified optional grayscale palette levels **2 / 4 / 8** only (default 2): evenly spaced rounded grays `Math.round(i * 255 / (levels - 1))`:
  - 2 → `[0, 255]`
  - 4 → `[0, 85, 170, 255]`
  - 8 → `[0, 36, 73, 109, 146, 182, 219, 255]`
  - Quantization `Q(v)` chooses the nearest palette value to real `v`, ties choosing the lighter/smaller index. No arbitrary palette, color palette, or palette-file promise; mode and levels are the parameters.
- Luma is rounded Rec.709 `Math.round(0.2126R + 0.7152G + 0.0722B)`. Output RGB is `[v,v,v]`.
- Alpha rules (explicit): input alpha is preserved for every visible pixel. `alpha = 0` pixels output `[0,0,0,0]`; their hidden RGB is never read, their luma is ignored, and Floyd–Steinberg error is never propagated to a fully transparent neighbour. Semi-transparent pixels (`alpha > 0`) participate normally using unweighted RGB luma and keep their original alpha.
- Row-wise yields every 16 rows and cancellation (`DITHER-9001`); metadata-stripped PNG `*-dithered.png`; preview and download are local.
- Errors: `DITHER-1001` invalid API config/pixels, `DITHER-1002` decode/encode, `DITHER-1004` file/edge/pixel limit, `DITHER-1006` missing/wrong file count, `DITHER-429` busy, `DITHER-9001` cancelled.
- Eight UI languages, responsive layout, versioned API `window.memejpgDither.v1`; browser-local only with no upload, third-party resource, runtime package, WASM, or network dependency.

## Scope and limits

- This is real grayscale dithering to 2/4/8 levels, not a CSS/preview filter and not a palette extraction/CSS tool. It is distinct from `threshold` (#37), which outputs a binary black/white image without error diffusion or ordered matrices. Both Bayer and Floyd–Steinberg are two modes of this one #58 catalogue item, not two features.
- Limits: file ≤64 MB; edge ≤8192 px; pixels ≤4,000,000; working memory includes decoded/output RGBA and exactly two `Float32Array(width)` error buffers (≤64 KiB for width 8192); no full-image error buffer. Larger input fails `DITHER-1004` without silent truncation.

## Upstream reference

Catalogue pin: `biering/ditherdance` `ditherdance@0.3.0` (Apache-2.0; tag `v0.3.0` / commit `629bde3b3009d5271baea0b5927458372a68c970`; `LICENSE` Apache-2.0, no `NOTICE`). Real implementation entry: `src/index.ts` exports `dither(image, options)` and dispatches `method: 'bayer'` to `ordered` (`src/ordered.ts`, generated Bayer matrix plus `spread`) or default/Floyd–Steinberg to `diffuse` (`src/diffusion.ts`, `KERNELS['floyd-steinberg']` with divisor 16 and taps `[1,0,7]`, `[-1,1,3]`, `[0,1,5]`, `[1,1,1]`); palettes/quantization live in `src/palette.ts`. This implementation was used only as algorithm reference. This site's fixed 4×4 matrix/single scan order, 2/4/8 unified palette only, rounded Rec.709 luma, two-row bounded buffers, transparent-pixel isolation, alpha policy, caps and cancellation are an independent pure-JS definition. No upstream code was copied and no runtime dependency/WASM/network resource was added.

## Automation

Namespace: `window.memejpgDither.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/dither.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b23.spec.ts --project=chromium
```
