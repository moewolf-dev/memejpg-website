# Photo to pencil sketch (`/tools/sketch`)

Pencil sketch from grayscale inversion, Gaussian smoothing and color-dodge composite, preserving tonal shading and alpha. Catalog item **#85 照片转铅笔素描线稿** (`sketch`). It is not an edge detector renamed and not a binary threshold.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `radius` integer 1–16 (default `4`); invalid values fail `SKETCH-1001` at process time and `configure` keeps prior values with `warnings`.
- **Pipeline**: for each pixel, `alpha=0` is treated as white paper `255` without reading hidden RGB; visible grayscale `gray=round(0.2126R+0.7152G+0.0722B)`; `inverted=255−gray`; separable Gaussian blur of inverted grayscale with kernel `2r+1`, `sigma=r/2`, normalized weights, horizontal then vertical pass with replicate-border clamping; color-dodge `out=min(255, round(gray×255/(255−blurredInverted)))` with rounded blend clamped to 0–254 so denominator ≥1 and `gray=0 → out=0`.
- **Tonal levels / alpha**: output is grayscale RGB with the source alpha byte preserved byte-for-byte on visible pixels; output `alpha=0` clears RGB to `(0,0,0,0)`. The dodge curve preserves multiple gray levels instead of producing a binary edge map.
- Deterministic, yields every 16 rows and cancellation `SKETCH-9001`; complexity `width×height×(2(2r+1)+4) ≤128,000,000` (`SKETCH-1004`). Output is sanitized PNG `<base>-sketch.png`; report includes radius/sigma, `visiblePixels`, `transparentPixels`, `minGray`, `maxGray`, `distinctGrayLevels`.

## Errors

`SKETCH-1001` invalid config/dimensions/buffer, `SKETCH-1002` decode/PNG encode failure, `SKETCH-1004` file/pixel/complexity limit, `SKETCH-1006` no file, `SKETCH-429` busy, `SKETCH-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `image-js/image-js` **MIT** `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d` (package `image-js@1.7.1`). Actual concept `grey(image)` + `gaussianBlur` + `invert` + color-dodge blend; this tool is an independent pure-TypeScript grayscale-invert/Gaussian/color-dodge implementation with explicit alpha/transparent-paper rules and tonal-level preservation; no image-js/CDN/runtime dependency.

## Automation

Page API namespace: `window.memejpgSketch.v1` — see [MCP.md](./MCP.md).
