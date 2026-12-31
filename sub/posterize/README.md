# Posterize (`/tools/posterize`)

Independent per-channel color posterization into 2–8 evenly spaced levels, with true alpha preservation and hidden-RGB clearing for fully transparent pixels. Catalog item **#51 色调分离/海报化** (`posterize`), distinct from duotone gradient mapping, threshold/binarization and dithering.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `levels` integer 2–8 (default `4`); invalid values fail `POSTERIZE-1001` at process time and `configure` keeps prior values with `warnings`.
- **Exact per-channel rule**: for each R, G, B independently, snap to the nearest of `levels` evenly spaced levels 0..255:
  `level = round(C × (levels − 1) / 255)`, `out = round(level × 255 / (levels − 1))`.
  For 4 levels this gives 0/85/170/255; channels never mix.
- **Alpha semantics**: the source alpha byte is preserved byte-for-byte (including semi-transparent pixels). If `alpha === 0`, output RGB is cleared to `(0,0,0,0)` and hidden RGB is never read. Output is sanitized RGBA PNG `<base>-posterized.png` via `sanitizedPng`.
- Deterministic, yields every 32 rows with cancellation checks (`POSTERIZE-9001`); operations `pixels×16 ≤128,000,000` (`POSTERIZE-1004`); source untouched.

## Errors

`POSTERIZE-1001` invalid config/dimensions/levels, `POSTERIZE-1002` decode/PNG encode failure, `POSTERIZE-1004` file/pixel/operation limit, `POSTERIZE-1006` no file, `POSTERIZE-429` busy, `POSTERIZE-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (package `jimp@2.3.0`). Actual API is `image.posterize(n): this` (mutates in place). Jimp v2 rounds each RGB channel to the nearest of `n` evenly spaced levels and leaves alpha unchanged; its `n` is rounded/clamped to **2–256** (not restricted to 2–8), and docs do not specify clearing hidden RGB at alpha=0. This tool intentionally restricts `n` to 2–8 per catalogue scope, preserves alpha and clears hidden RGB at `alpha=0`; its pure-TypeScript per-channel formula matches Jimp v2's nearest-level behavior within 2–8. No Jimp code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgPosterize.v1` — see [MCP.md](./MCP.md).
