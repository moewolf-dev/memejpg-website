# Alpha drop shadow (`/tools/alpha-shadow`)

Generate a soft drop shadow from the real alpha contour of one transparent PNG/WebP and composite the original on top, expanding the canvas so blur and offset are never clipped. Export a sanitized PNG.

## What it does

- Catalog item **#66 透明图投影** (`alpha-shadow`); distinct from `add-border`, `flatten-background`, `chroma-key` and `circle-crop`.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB) decoded locally. Source limits: ≤4096 px edge, ≤4,000,000 pixels; output limits: ≤4096 px edge, ≤4,000,000 pixels, ≤200,000,000 operations (`sourcePixels + canvasPixels × (4×kernelLength + 8)`). Exceeding limits fails early with `SHADOW-1004`.
- **Configuration** (all fields explicit):
  - `color`: `#rrggbb`, default `#000000`.
  - `opacity`: finite number 0–100 (%), default `40`.
  - `offsetX` / `offsetY`: integers −1024..1024, default `8` / `8` (positive moves right/down).
  - `blurRadius`: integer 0–10 px, default `4`.
  - Invalid values are rejected during processing (`SHADOW-1001`); page API `configure` keeps the previous value and returns `warnings`.
- **Real alpha only**: only the alpha channel is shifted; `alpha=0` pixels are skipped and hidden RGB is never read. Original alpha values stay unassociated.
- **Canvas expansion**: with radius `r`, bounds are `left=min(0, offsetX−r)`, `top=min(0, offsetY−r)`, `right=max(w−1, w−1+offsetX+r)`, `bottom=max(h−1, h−1+offsetY+r)`, so negative offsets and blur tails are never cropped; original pixels sit at `(−left, −top)`, shadow at `(−left+offsetX, −top+offsetY)`.
- **Blur**: separable Pascal/binomial kernel of length `2r+1` with coefficients `C(2r,k)` and denominator `2^(2r)` per axis, zero outside the canvas; `r=0` is a hard offset copy. Blurred alpha is scaled by `opacity/100` and rounded: `shadowAlpha = round(blurred × opacity / 100)` clamped 0..255. The shadow color is filled behind that alpha.
- **Composite** (original over shadow, straight alpha): for source alpha `sa` and shadow alpha `ba` (0..255), `den = sa×255 + ba×(255−sa)`, `outA = round(den/255)`, `outC = round((Cs×sa×255 + Cb×ba×(255−sa)) / den)`; where `sa=0`, source RGB and hidden values are ignored. Output `alpha=0` pixels are `(0,0,0,0)`.
- **Output**: sanitized PNG `<base>-shadow.png`; `<base>` is the input name without extension. Yields and checks cancellation (`SHADOW-9001`) so large images stay responsive; source untouched; no upload/telemetry/CDN/script execution.

## Errors

`SHADOW-1001` invalid dimensions/config/pixels, `SHADOW-1002` decode/PNG encode failure, `SHADOW-1004` file/source/output/operation limit, `SHADOW-1006` no files, `SHADOW-429` busy, `SHADOW-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`, package `@techstark/opencv-js@5.0.0-release.1` (OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`). The catalogue entry `cv.GaussianBlur(alpha, shadow, offset) + cv.addWeighted / 颜色合成` is pseudocode and not a real signature: OpenCV exposes `GaussianBlur(src, dst, ksize, sigmaX[, sigmaY[, borderType]])` and `addWeighted(src1, alpha, src2, beta, gamma, dst)` / per-pixel compositing. This tool references only the general Gaussian-blur/compositing semantics and is an independent pure-TypeScript implementation in `core/alpha-shadow.ts` with its own Pascal/binomial kernel, zero-padded expanded canvas, rounding and straight-alpha formulas; no OpenCV, opencv-js, WASM or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgAlphaShadow.v1` — see [MCP.md](./MCP.md).
