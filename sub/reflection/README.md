# Image reflection effect (`/tools/reflection`)

Keep the original image untouched, expand the canvas below it, insert an explicit transparent gap and draw a fading mirror reflection from the bottom edge. Catalog item **#86 图片倒影效果** (`reflection`). It is not a simple vertical flip and not a drop shadow.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `gap` integer pixels 0–1024 (default `16`), `heightPercent` integer 1–100 (default `50`) reflection height as a percentage of source height, `opacity` integer 0–100 (default `50`) start opacity of the reflection. Invalid values fail `REFLECT-1001` at process time and `configure` keeps prior values with `warnings`.
- **Geometry**: output width = source width; `reflectionHeight = max(1, round(sourceHeight × heightPercent / 100))`; output height = `sourceHeight + gap + reflectionHeight` (≤4096 px, ≤4,000,000 output pixels, else `REFLECT-1004`).
- **Original preserved**: source rows `[0, sourceHeight)` are copied **byte-for-byte** to the top of the output, including existing semi/transparent alpha and RGB. Gap rows are fully transparent `(0,0,0,0)`.
- **Reflection fade**: for row `k = 0..reflectionHeight−1`, source row `y = sourceHeight − 1 − k` (mirror across the bottom edge) is sampled at the same x. Output RGB comes from the source; output alpha `= round(sourceAlpha × opacity / 100 × fade)` where `fade = (reflectionHeight − 1 − k) / (reflectionHeight − 1)` (or `1` when `reflectionHeight = 1`), so the first reflection row starts at the configured opacity and the last row fades to 0. Reflection pixels with `sourceAlpha = 0` or resulting alpha 0 are left transparent and never copy hidden RGB.
- Deterministic, yields every 32 rows with cancellation checks (`REFLECT-9001`); operations `(outputPixels×8 + sourcePixels) ≤ 128,000,000`. Output is sanitized PNG `<base>-reflection.png`; preview and metadata are available.

## Errors

`REFLECT-1001` invalid config/dimensions/buffer, `REFLECT-1002` decode/PNG encode failure, `REFLECT-1004` file/source/output/operation limit, `REFLECT-1006` no file, `REFLECT-429` busy, `REFLECT-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `jimp-dev/jimp` **MIT** `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (package `jimp@2.3.0`). Actual Jimp v2 APIs include `image.flip({ vertical: true }): this` (mutates in place), `image.fade(f: number): this` (removes fraction `f` of every pixel's current opacity, equivalent to `opacity(1−f)`) and `image.composite(src, x?, y?, options?): this`; the catalogue shorthand `image.flip(...).fade(0.6) + composite` is conceptual, not a single call. This tool is an independent pure-TypeScript implementation that preserves the original rows exactly, uses a per-row linear fade from configured opacity to 0 (not Jimp's uniform fade), handles alpha=0 hidden RGB explicitly and returns an expanded canvas PNG; no Jimp code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgReflection.v1` — see [MCP.md](./MCP.md).
