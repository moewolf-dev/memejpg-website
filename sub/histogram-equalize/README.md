# Global Histogram Equalization (`/tools/histogram-equalize`)

Apply global histogram equalization to one raster's luminance and download a real transparent PNG with grayscale pixels and preserved alpha.

## What it does

- Choose **one** raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤64 MB, ≤8192 px edge, ≤16,777,216 pixels, ≤33,554,432 operations; larger fails `HISTEQ-1004`).
- Convert to grayscale with fixed rounded Rec.709 luma: `L = Math.round(0.2126R + 0.7152G + 0.0722B)`.
- Build a **global 256-bin luminance histogram** over every pixel with `alpha > 0` (semi-transparent pixels count once and are not alpha-weighted). Pixels with `alpha = 0` are excluded entirely, including their hidden RGB.
- Equalization LUT follows OpenCV-style `equalizeHist` anchoring with explicit `Math.round` half-up rounding:
  - All transparent (`included = 0`): output stays transparent black `[0,0,0,0]`; no division.
  - Single included luminance `v` (all included pixels have the same luma): output is grayscale `v`, preserving each alpha; no division.
  - Otherwise let `low` be the lowest non-empty bin, `N` the included pixel count, and `scale = 255 / (N - hist[low])`: `LUT[low] = 0`, and for `i > low`, `LUT[i] = Math.round(cumulativeHistogram(i) * scale)`. The `lowest nonzero bin -> 0` anchor matches OpenCV's algorithm, not a naive unshifted CDF.
- Output RGB is `[LUT[L], LUT[L], LUT[L]]` for visible pixels and input alpha is copied unchanged. Output `alpha = 0` pixels are `[0,0,0,0]` (hidden RGB cleared).
- Output is metadata-stripped `*-equalized.png`; preview and download are local.
- Row-wise async yields and cancellation (`HISTEQ-9001`) run in both histogram and remap passes.
- Errors: `HISTEQ-1001` invalid API config/pixels, `HISTEQ-1002` decode/encode, `HISTEQ-1004` file/edge/pixel/operation limit, `HISTEQ-1006` missing/wrong file count, `HISTEQ-429` busy, `HISTEQ-9001` cancelled.
- Eight UI languages and versioned API `window.memejpgHistogramEqualize.v1`; fully browser-local, no upload, third-party CDN or paid service.

## Scope and limits

- This is a true global luminance histogram / CDF remapping tool, not `histogram-view` (#49 statistics only), `threshold` (#37 binary black/white + Otsu), normal luminance/contrast sliders, duotone/color-correct colour adjustments, or CLAHE (#43 local adaptive equalization). It is not a generic brightness or contrast filter.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0), corresponding upstream OpenCV `5.1.0` (Apache-2.0; tag `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`). `cv.equalizeHist(gray, dst)` is used only as the algorithm reference for its 256-bin histogram/lut formulation; this site's Rec.709 grayscale conversion, alpha exclusion/preservation, JS `Math.round` rounding, constant/all-transparent behavior and row-wise cancellation are an independent definition. No OpenCV/opencv-js/WASM code or runtime dependency is bundled; `core/histogram-equalize.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgHistogramEqualize.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/histogram-equalize.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b20.spec.ts --project=chromium
```
