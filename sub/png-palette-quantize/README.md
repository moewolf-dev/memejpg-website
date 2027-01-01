# PNG palette quantization (`/tools/png-palette-quantize`)

Convert a local raster into a **real indexed-color PNG** (IHDR color type 3, 8-bit palette indices) with PLTE, optional tRNS, selectable 2–256 palette colors, selectable transparency strategy and a lossy quantized preview. Catalog item **#22 PNG 调色板量化** (`png-palette-quantize`). Distinct from color-levels/posterize, palette extraction (`palette-css`) and dithering.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `colors` integer 2–256 (default `64`), `transparency` `keep` (default) / `binary` / `flatten`. Invalid values fail `QUANT-1001` at process time; `configure` keeps prior values with `warnings`.
- **Transparency strategies**:
  - `keep`: RGBA palette with `tRNS` alpha per palette entry; `alpha=0` is normalized to transparent black without reading hidden RGB; partial alpha is quantized into palette entries.
  - `binary`: pixels `alpha<128` map to reserved palette index 0 with `tRNS[0]=0`; `alpha>=128` keeps straight RGB opaque (no white composite).
  - `flatten`: straight RGBA is composited over opaque white and the palette is opaque (no tRNS).
- **Quantizer**: independent deterministic 4-bit RGBA histogram + weighted median-cut palette (<= requested colors), nearest palette mapping without dithering; no UPNG/NeuQuant/gifenc code or runtime dependency. Lossy preview reports `paletteEntries`, `meanAbsError`, `maxAbsError`.
- **PNG output**: IHDR color type 3 / bit depth 8, PLTE (3×entries), tRNS only when any alpha <255, IDAT zlib-compressed scanlines with filter 0, IEND; no metadata/text chunks. Output `<base>-palette.png`.
- **Worker/limits**: quantization + indexed PNG re-encoding run in a restricted cancellable module Worker (terminated on success/error/cancel/timeout); limits 64 MiB file / 4096 px / 4,000,000 px / 64 MiB output / 128,000,000 operations; cancellation `QUANT-9001`.

## Errors

`QUANT-1001` invalid config/dimensions/buffer/palette, `QUANT-1002` decode/encode failure, `QUANT-1004` file/pixel/operation/output limit, `QUANT-1006` no file, `QUANT-429` busy, `QUANT-9001` cancelled/worker failure/timeout.

## Upstream reference

Catalogue pin: `photopea/UPNG.js` **MIT** commit `5e5af183a3dda1e320b90a1830b3f64bc92010d4` (package `upng-js@2.1.0`). Actual concept `UPNG.encode([rgba.buffer], width, height, colors, 0)` palette quantization output PNG; UPNG depends on pako/NeuQuant. This tool is an independent pure-TypeScript median-cut quantizer + indexed PNG writer; no UPNG/pako code or runtime dependency.

## Automation

Page API namespace: `window.memejpgPngPaletteQuantize.v1` — see [MCP.md](./MCP.md).
