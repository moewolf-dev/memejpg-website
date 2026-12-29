# Emboss Filter (`/tools/emboss`)

Apply a fixed-direction 3×3 grayscale emboss filter to one raster and download a real transparent PNG.

## What it does

- Choose **one** raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels, ≤36,000,000 operations; larger fails `EMBOSS-1004`).
- Convert every visible pixel to rounded Rec.709 luma: `L = Math.round(0.2126R + 0.7152G + 0.0722B)`.
- Fixed directional 3×3 emboss kernel (row-major), center anchor `(1,1)`:
  ```
  [-2, -1,  0]
  [-1,  0,  1]
  [ 0,  1,  2]
  ```
  Kernel weights sum to `0`. Each visible output is grayscale:
  `V = clamp(128 + Σ K[dy][dx] * sampleLuma(x+dx, y+dy), 0, 255)`.
  The `+128` offset gives every uniform color block neutral gray `128`; a brighter/darker ridge produces paired bright/dark emboss values on opposite sides in the fixed direction.
- Edge and transparency policy (explicit, deterministic):
  - Coordinates outside the image use **clamp-to-edge** (replicate nearest edge sample).
  - Neighbors with `alpha = 0` are **transparent**: their hidden RGB is completely ignored and they substitute the **center pixel's luma** in the kernel, so hidden transparent RGB can never affect visible output and uniform visible regions beside transparency stay neutral gray.
  - Pixels with `alpha > 0` (including semi-transparent pixels) contribute their rounded luma once with their full kernel weight; output preserves the input alpha exactly. Output `alpha = 0` pixels are `[0,0,0,0]` (hidden RGB cleared).
- Output RGB is `[V, V, V]`; metadata-stripped PNG `*-embossed.png`; preview and download are local.
- Row-wise async yields and cancellation (`EMBOSS-9001`) run in both luma-precompute and kernel passes.
- Errors: `EMBOSS-1001` invalid API config/pixels, `EMBOSS-1002` decode/encode, `EMBOSS-1004` file/edge/pixel/operation limit, `EMBOSS-1006` missing/wrong file count, `EMBOSS-429` busy, `EMBOSS-9001` cancelled.
- Eight UI languages and versioned API `window.memejpgEmboss.v1`; fully browser-local, no upload/third-party CDN/paid service.

## Scope and limits

- This is a fixed 3×3 directional grayscale emboss filter with explicit offset/clamp/transparency semantics. It is not USM sharpening (#55, Gaussian blur + addWeighted), Canny edge detection (#56 edge map), normal-map generation (#77 tangent-space normals), or a CSS/preview-only filter; it exports real pixels in a transparent PNG.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0), corresponding upstream OpenCV `5.1.0` (Apache-2.0; tag `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`; `modules/imgproc/src/filter.dispatch.cpp` `cv::filter2D`). `filter2D` / `crossCorr` is referenced only for the general 3×3 correlation idea; its default reflect border and direct 8-bit handling are not copied or assumed equivalent. This tool's fixed kernel, `+128` offset, rounded Rec.709 grayscale conversion, clamp edge + transparent-center-luma substitution, alpha policy and JS clamping/rounding are an independent definition. No OpenCV/opencv-js/WASM code or runtime dependency is bundled; `core/emboss.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgEmboss.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/emboss.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b21.spec.ts --project=chromium
```
