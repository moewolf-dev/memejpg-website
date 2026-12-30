# CMYK separation preview (`/tools/cmyk-separation`)

Export four real grayscale ink-channel PNGs (C, M, Y, K) plus a ZIP for one raster image using simple sRGB math. This is a preview/export aid, not ICC or GCR print separation.

## What it does

- Catalog item **#45 CMYK 分色预览** (`cmyk-separation`); distinct from RGB channel split and the Color Tone editor.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels, 16,000,000 operations) and decodes locally.
- **Conversion contract** (independent implementation of `color-convert` `rgb.cmyk` semantics):
  - Normalize `r,g,b` to 0–1; `k = min(1−r, 1−g, 1−b)`.
  - When `k = 1` (pure black), `c = m = y = 0` explicitly (no division by zero).
  - Otherwise `c = (1−r−k)/(1−k)`, `m = (1−g−k)/(1−k)`, `y = (1−b−k)/(1−k)`.
  - **Mathematical ink amount = round(fraction × 255)**: `0` = no ink, `255` = full ink. This ink value is kept distinct from the PNG pixel value.
  - **PNG display grayscale = 255 − ink amount**: `0` = black/full ink, `255` = white/no ink. Each channel is written as independent grayscale RGBA with `R=G=B=255−ink`, not as an RGB channel split. Thus a white source gives four white PNGs; a black source gives K black and C/M/Y white; pure red gives C white, M/Y black, K white.
  - No ICC profile evaluation, no GCR/UCR/black generation, no ink limit or color-managed proofing, and not a claim of exact print separation.
- **Alpha/hidden RGB**: alpha is copied unchanged (partial alpha preserved; ink is derived from unassociated RGB). Fully transparent pixels (`alpha=0`) are an explicit exception: they output `(0,0,0,0)` in every channel (not white), clearing hidden RGB.
- Outputs four sanitized PNGs named `<base>-cmyk-c.png`, `-m`, `-y`, `-k`, each individually downloadable, plus `<base>-cmyk-separation.zip`; selected preview defaults to C. Deterministic, cancellable (`CMYK-9001`), source untouched, no upload/telemetry.

## Errors

`CMYK-1001` invalid, `CMYK-1002` decode/encode failure, `CMYK-1004` file/dimension/pixel/operation limit, `CMYK-1006` no files, `CMYK-429` busy, `CMYK-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `Qix-/color-convert` MIT `3.1.3` / commit `5c106a633b5cd2de554d9c287ad31f9eeca7a271`, entry `rgb.cmyk` semantics only. No color-convert code or runtime dependency is imported; the independent implementation is in `sub/image-toolkit/core/cmyk-separation.ts`.

## Automation

Page API namespace: `window.memejpgCmykSeparation.v1` — see [MCP.md](./MCP.md).
