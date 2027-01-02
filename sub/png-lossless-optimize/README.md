# PNG lossless optimizer (`/tools/png-lossless-optimize`)

True lossless, byte-deterministic optimization for **static non-interlaced 8-bit RGB (color type 2) or RGBA (color type 6) PNG** files. Catalog item **#21 PNG 无损优化** (`png-lossless-optimize`). Distinct from Canvas re-encoding (Image Compressor), palette quantization (`png-palette-quantize`) and metadata stripping (`exif-cleaner`).

## What it does

- Accepts one local PNG (≤64 MiB; ≤4096 chunks including IHDR and IEND; ≤4096 px edge / ≤4,000,000 pixels; decompressed scanlines ≤20 MiB). No upload, telemetry, CDN, WASM or runtime dependency.
- **Strict validation**: verifies the 8-byte PNG signature, chunk types, chunk lengths/bounds, chunk order and every CRC32; rejects trailing bytes after IEND, duplicate IHDR/PLTE, non-consecutive IDAT, APNG chunks (`acTL`/`fcTL`/`fdAT`), indexed color, grayscale, other bit depths, interlaced PNG, unknown critical chunks and invalid tRNS. zlib IDAT is inflated with a hard output cap and explicit header/Adler-32 checks; all five PNG row filters (0 none, 1 Sub, 2 Up, 3 Average, 4 Paeth) are reversed exactly.
- **True lossless recompression**: chooses among adaptive 0–4 filter selection and fixed filters 0–4, recompresses IDAT with the existing `fflate` zlib level 9, and keeps every non-IDAT chunk **byte-for-byte in original order** (colour chunks, text, EXIF, XMP, time and other ancillary chunks). Every original sample byte — including hidden RGB at `alpha=0` — is preserved exactly; no Canvas decode/encode is used.
- **No-gain guard**: when the recompressed PNG is not smaller than the input, the exact original input bytes are returned, `optimized: false` and `filterStrategy: 'original'`.
- **Privacy reminder**: metadata is deliberately preserved; the UI and docs tell users to strip metadata first if they plan to publish the file.
- **Worker/limits**: parsing, unfiltering, refiltering and recompression run in a restricted cancellable module Worker (terminated on success/error/cancel/timeout); limits 64 MiB input/output / 4096 px edge / 4,000,000 pixels / 20 MiB decompressed / 128,000,000 operations; cancellation `PNGOPT-9001`. Output `<base>-optimized.png`; report includes dimensions, color type, channels, input/output bytes, original filters, chosen strategy, preserved ancillary chunk types, operations and semantics.

## Errors

`PNGOPT-1001` invalid input type/config, `PNGOPT-1002` not PNG/corrupt chunk/CRC/zlib/Adler-32/scanline failure, `PNGOPT-1003` unsupported PNG variant (APNG, indexed, grayscale, 16-bit, interlaced, unknown critical chunk), `PNGOPT-1004` file/pixel/decompressed/operation/output limit, `PNGOPT-1006` no file, `PNGOPT-429` busy, `PNGOPT-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pin: `jamsinclair/jSquash` — `@jsquash/oxipng@2.3.0` **Apache-2.0**, commit `68a7201e5b4d9703bf65670fb0284d16536dd145` — entry concept `optimise(pngBuffer, { level, optimiseAlpha, interlace })`. This tool is an independent pure-TypeScript PNG chunk/zlib/filter optimizer using the existing `fflate` dependency; it ships no oxipng/WASM and imports no jSquash code.

## Automation

Page API namespace: `window.memejpgPngLosslessOptimize.v1` — see [MCP.md](./MCP.md).
