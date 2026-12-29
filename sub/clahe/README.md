# CLAHE local contrast (`/tools/clahe`)

Apply true tiled Contrast Limited Adaptive Histogram Equalization (CLAHE) to one raster's rounded Rec.709 luminance and download a real grayscale transparent PNG.

## What it does

- Choose **one** raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels; larger fails `CLAHE-1004`).
- Parameters: `clipLimit` in `[1, 10]` (default `2`, finite number; fractional values allowed) and square tile grid `tiles` in integer `[2, 16]` (default `8`). Invalid config values keep the previous/default value with a warning (`expected-1-10`, `expected-integer-2-16`); non-object config returns `CLAHE-1001`.
- Luminance is `L = Math.round(0.2126R + 0.7152G + 0.0722B)`. Output RGB is `[v, v, v]` (real grayscale, not a preview filter, not #42 global equalization).
- **Tiling and padding (independent fixed definition).** `tileW = ceil(width / tiles)`, `tileH = ceil(height / tiles)`; tiles are laid out `(tiles × tiles)` row-major from `(0, 0)`. Every tile window is exactly `tileW × tileH`; global coordinates beyond the image edge are filled by reflection `reflect101(g, n)` (`p = 2(n-1)`, `m = g mod p`, `m < n ? m : p - m`; `n=1` maps to `0`). Thus odd sizes, narrow images smaller than the grid and edge tiles are defined deterministically without cropping or rescaling; in-bounds pixels can be sampled more than once when padding reflects, exactly like a padded tile.
- **Per-tile histogram (alpha explicit).** For each tile, 256-bin histogram over rounded luma of sampled pixels with `alpha > 0` only. `alpha = 0` pixels are excluded from all statistics, are never read for luma, and output `[0,0,0,0]` (hidden RGB cleared). Semi-transparent pixels (`alpha > 0`) participate normally by unweighted RGB luma and keep their original alpha. If a tile has zero visible samples (empty tile) or only one distinct luma value (uniform tile), its LUT is the identity `LUT[i] = i` (no division by zero, uniform tiles stay unchanged).
- **Clipping and deterministic excess redistribution.**
  1. `cap = max(1, floor(clipLimit × N / 256))` where `N` is the visible sample count of that tile.
  2. Every bin above `cap` is clipped to `cap`; the sum of removed counts is `excess`.
  3. `batch = floor(excess / 256)`, `residual = excess − 256 × batch`. Add `batch` to all 256 bins.
  4. If `residual > 0`, `step = max(floor(256 / residual), 1)`; starting at bin `0`, add `1` to `hist[i]` for `i = 0, step, 2·step, …` exactly `residual` times. Deterministic, no randomness, no hidden remainder.
- **Per-tile CDF LUT.** `sum += hist[i]`; `LUT[i] = Math.round(sum × 255 / N)`. LUT is monotonic within a tile and maps that tile's clipped distribution to 0–255.
- **Bilinear interpolation between adjacent tile centers.** For pixel `(x, y)`: `fx = (x + 0.5) / tileW − 0.5`, `gx = floor(fx)`, `wx = fx − gx`, index `x0 = clamp(gx, 0, tiles−1)`, `x1 = clamp(gx+1, 0, tiles−1)`; vertically `fy = (y + 0.5) / tileH − 0.5`, `gy = floor(fy)`, `wy = fy − gy`, `y0/y1` clamped identically. Sample `t0=LUT[y0,x0,L]`, `t1=LUT[y0,x1,L]`, `b0=LUT[y1,x0,L]`, `b1=LUT[y1,x1,L]`; value `Math.round((t0(1−wx)+t1·wx)(1−wy) + (b0(1−wx)+b1·wx)·wy)`. Edge pixels clamp to the nearest tile LUT (weight outside grid is folded by clamping). This is local block interpolation, distinct from a single global mapping.
- **Determinism and difference.** Fixed operation order IEEE-754 arithmetic, no randomness/time/state. Local LUTs + bilinear blending differ from global histogram equalization (#42) and ordinary contrast/brightness sliders.
- **Limits, yields, cancellation.** Input edge ≤8192 px, pixels ≤4,000,000, operations `8 × pixels + 256 × tiles²` ≤32,000,000 (`CLAHE-1004`). Tile pass yields every 8 tiles, row pass yields every 16 rows; cancellation throws `CLAHE-9001` at the next boundary.
- Output is a metadata-stripped 8-bit RGBA PNG `*-clahe.png` with true grayscale values and preserved alpha; preview/download are local.

## Scope and limits

- This is tiled CLAHE local contrast (#43), not #42 global histogram equalization, not a display-only histogram, not a contrast/saturation slider, and not an OpenCV/WASM wrapper. It has one algorithm (no alternate interpolation/clip modes) and one raster input.
- Limits: file ≤64 MB; edge ≤8192 px; pixels ≤4,000,000; clip limit 1–10; tile grid 2–16; operation cap 32,000,000. Larger input fails `CLAHE-1004` without silent truncation.
- Errors: `CLAHE-1001` invalid API config/pixels, `CLAHE-1002` decode/encode, `CLAHE-1004` file/edge/pixel/operation limit, `CLAHE-1006` missing/wrong file count, `CLAHE-429` busy, `CLAHE-9001` cancelled.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`), entry `cv.createCLAHE(clipLimit, tileGridSize).apply(src, dst)`. Corresponding OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585` `modules/imgproc/src/clahe.cpp` was used only as algorithm reference: 256-bin tile histograms, padded tiles, `cap = max(1, floor(clipLimit × tileArea / 256))`, clipped excess batch + strided residual redistribution, cumulative CDF LUT scaled to 255, and bilinear blending between tile centers with `x/tileW − 0.5` style coordinates. This site's rounded Rec.709 luma grayscale output, alpha=0 exclusion/RGB clearing and alpha preservation, empty/uniform identity LUT rule, explicit ceil tile width/height and reflect-101 padding, rounded CDF/final interpolation, limits, cancellation and error codes are an independent pure-JS definition. No upstream code was copied and no runtime dependency, WASM, CDN or network resource was added.

## Automation

Namespace: `window.memejpgClahe.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/clahe.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b24.spec.ts --project=chromium
```
