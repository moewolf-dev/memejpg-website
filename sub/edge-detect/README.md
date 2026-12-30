# Canny edge detector (`/tools/edge-detect`)

Produce a real Canny-style edge map from one local raster and export an opaque 0/255 PNG. This is a grayscale edge detector with smoothing, gradients, non-maximum suppression, double thresholds and hysteresis — not an emboss or sharpen filter.

## What it does

- Catalog item **#56 Canny 边缘检测** (`edge-detect`); distinct from `emboss`, `defringe`, `unsharp-mask` and `connected-components`.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels, ≤128,000,000 operations = `pixels × 32`) and decodes locally.
- **Exact semantics**:
  1. **Grayscale**: `alpha=0` is treated as gray `0` and its hidden RGB is never read; otherwise `gray = round(0.2126R + 0.7152G + 0.0722B)` in 0..255.
  2. **Gaussian smoothing**: separable binomial radius-3 kernel `[1,6,15,20,15,6,1]/64` applied horizontally then vertically with clamp-to-edge on the original 8-bit gray image (integer sums, denominator 64 per axis).
  3. **Sobel gradients**: interior `3×3` Sobel only; `gx = (tr+2mr+br)−(tl+2ml+bl)`, `gy = (bl+2bc+br)−(tl+2tc+tr)` on the 4096-scaled blurred sums; magnitude is `sqrt(gx²+gy²)/(4×64×64)` (8-bit gradient units, full 0→255 step ≈ 255). Pixels on the outer 1-px border have no edge (`state=0`).
  4. **Non-maximum suppression**: 4 quantized directions (`horizontal`, `down-right`, `vertical`, `down-left` from `|gx|`/`|gy|` and sign of `gx·gy`); a pixel survives only when `mag > 0` and `mag ≥` both neighbours (ties kept).
  5. **Double threshold + hysteresis**: `lowThreshold`/`highThreshold` are integers 0–255 with `lowThreshold ≤ highThreshold` (defaults `30`/`90`). Survivors with `mag ≥ high` are strong, `mag ≥ low` are weak. Strong pixels seed an 8-connected flood over weak pixels; only strong+hysteresis-connected pixels become edges.
  6. **Small images**: width `< 3` or height `< 3` produce an all-black opaque map (no edges).
- **Output**: opaque grayscale RGBA edge map (edge `255,255,255,255`, non-edge `0,0,0,255`) as sanitized PNG `<base>-edges.png`; metadata stripped.
- **Threshold validation**: processing rejects non-integer/out-of-range values or `low > high` with `EDGE-1001`; the page API `configure` keeps the previous value and returns `warnings`.
- Deterministic, yields during passes and hysteresis (cancellable `EDGE-9001`), source untouched, no upload/telemetry/CDN/script execution.

## Errors

`EDGE-1001` invalid dimensions/config/pixels, `EDGE-1002` decode/PNG encode failure, `EDGE-1004` file/dimension/pixel/operation limit, `EDGE-1006` no files, `EDGE-429` busy, `EDGE-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `image-js/image-js` **MIT** `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`, package `image-js@1.7.1`. The actual upstream API in [`src/morphology/cannyEdgeDetector.ts`](https://github.com/image-js/image-js/blob/21d5baabc4f967f947948329a00983f16cf8a05d/src/morphology/cannyEdgeDetector.ts) is `cannyEdgeDetector(image, { lowThreshold = 0.04, highThreshold = 0.1, gaussianBlurOptions = { sigma: 1 }, hysteresis = true })`, accepting only `GREY` images and returning a `Mask`. The catalogue entry's `blur` field is inaccurate: the real option is `gaussianBlurOptions` (plus `hysteresis`). This tool is an independent pure-TypeScript implementation in `core/edge-detect.ts` with explicit 8-bit thresholds, fixed documented binomial smoothing and its own alpha/border/hysteresis rules; no image-js code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgEdgeDetect.v1` — see [MCP.md](./MCP.md).
