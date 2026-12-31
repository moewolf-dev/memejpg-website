# Oil paint filter (`/tools/oil-paint`)

Painterly oil filter driven by neighborhood luminance buckets and dominant-bucket color means, with border/transparent-pixel handling and an explicit complexity cap. Catalog item **#60 油画艺术滤镜** (`oil-paint`). It is neither posterization nor a median filter.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `radius` integer 1–8 (default `2`) square brush radius; `intensity` integer 2–64 (default `20`) luminance bucket count. Invalid values fail `OIL-1001` at process time and `configure` keeps prior values with `warnings`.
- **Exact rule**: for each pixel with `alpha > 0`, inspect the square neighborhood `[x−r, x+r] × [y−r, y+r]` clamped to image bounds. Skip neighbors with `alpha === 0` (and never read their hidden RGB). For each included neighbor compute `luma = round(0.2126·R + 0.7152·G + 0.0722·B)` and `bucket = min(intensity−1, floor(luma·intensity / 256))`. Count pixels per bucket; choose the bucket with the highest count, breaking ties to the **lowest bucket index**. Output RGB is the rounded per-channel mean of pixels in that dominant bucket; the center alpha byte is preserved byte-for-byte. Pixels with center `alpha === 0` become `(0,0,0,0)` without reading hidden RGB.
- Because fully transparent pixels and out-of-bounds positions are excluded, borders and transparent holes never pull colors toward black/transparent; this is explicitly not median filtering (no order statistics) and not posterization (outputs are continuous means, not quantized levels).
- Deterministic, yields every 16 rows with cancellation checks (`OIL-9001`); complexity `width×height×(2r+1)² ≤ 128,000,000` neighborhood samples (`OIL-1004`); source untouched. Output is sanitized PNG `<base>-oil-paint.png`.

## Errors

`OIL-1001` invalid config/dimensions/buffer, `OIL-1002` decode/PNG encode failure, `OIL-1004` file/pixel/complexity limit, `OIL-1006` no file, `OIL-429` busy, `OIL-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `silvia-odwyer/photon` **Apache-2.0** commit `685f5b155b36c5611c08ca678bb78ddbab3edbac` (package `@silvia-odwyer/photon@0.3.3`). Actual API: `oil(photonImage, radius: number, intensity: number): void`, matching Rust `photon_rs::effects::oil(&mut PhotonImage, radius: i32, intensity: f64)`; the catalogue shorthand `new PhotonImage(...); oil(...)` omits that it mutates the `PhotonImage` in place. Photon computes equal-channel average `(R+G+B)/3`, uses a slightly narrower boundary test and writes opaque alpha; this tool is an independent pure-TypeScript implementation using rounded Rec.709 luma, inclusive bounds with transparent-pixel exclusion, alpha preservation and an explicit complexity cap. No Photon/WASM code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgOilPaint.v1` — see [MCP.md](./MCP.md).
