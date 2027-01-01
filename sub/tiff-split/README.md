# Multi-page TIFF to PNG ZIP (`/tools/tiff-split`)

Split classic multi-page TIFF into deterministic PNG files in a ZIP. Catalog item **#14 多页 TIFF 拆分为 PNG ZIP** (`tiff-split`). Supports B31-exported uncompressed classic TIFF and standard 8-bit RGB/RGBA strips with strict validation and explicit per-page errors.

## Supported scope

- Classic TIFF only: `II` little-endian or `MM` big-endian, magic `42`, 32-bit offsets (BigTIFF `43` rejected `TIFFSPLIT-1003`).
- `Compression=1` (uncompressed), `PhotometricInterpretation=2` (RGB), `SamplesPerPixel=3` (RGB opaque) or `4` (RGBA), `BitsPerSample=[8…]`, `PlanarConfiguration=1` (chunky).
- One or more strips: `RowsPerStrip`, `StripOffsets`, `StripByteCounts`; strip count must equal `ceil(height/RowsPerStrip)`, every strip must have exact expected `rows×width×samples` bytes, strips must be within file bounds and non-overlapping, covering every row.
- `ExtraSamples` for RGBA: absent/`0`/`2` = unassociated alpha (straight RGBA copied; `alpha=0` clears hidden RGB); `1` = associated alpha (un-premultiplied to straight RGBA; `alpha=0` clears RGB); other values rejected `TIFFSPLIT-1003`.
- Rejected: compression (LZW/CCITT/JPEG/Deflate/etc.), planar-separated, CMYK/palette/grayscale, 16-bit, BigTIFF, malformed/truncated structures.
- Limits: input ≤64 MiB, ≤16 pages, ≤4096 px edge, ≤4,000,000 px/page, ≤16,000,000 total pixels, operations `pixels×8 ≤128,000,000`, ZIP output ≤80 MiB; IFD entry count ≤4096; IFD chain cycles/repeated/out-of-bounds offsets rejected `TIFFSPLIT-1005`. No upload, telemetry, CDN, WASM or runtime dependency.
- **Per-page errors, no fake success**: IFD chain/global limits fail the job; per-page tag/strip/decode errors are collected and reported in result metadata and `tiff-split-errors.json` inside the ZIP, while successful pages still produce `<base>-pages.zip` entries `page-01.png`, `page-02.png`, … deterministic order. If every page fails the job throws the page error. Partial success is never reported as all pages OK.

## Errors

`TIFFSPLIT-1001` invalid input bytes, `TIFFSPLIT-1002` PNG/ZIP encode failure, `TIFFSPLIT-1003` unsupported TIFF feature, `TIFFSPLIT-1004` input/pages/dimensions/pixels/operations/output limit, `TIFFSPLIT-1005` malformed TIFF/IFD cycle/offset/strip error, `TIFFSPLIT-1006` no file, `TIFFSPLIT-429` busy, `TIFFSPLIT-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095` (package `utif@3.1.0`). Actual API concept `UTIF.decode(buffer)` → IFD array → `UTIF.decodeImage + UTIF.toRGBA8`; UTIF supports many compression variants, while this tool intentionally implements a strict independent pure-TypeScript subset for B31 classic TIFF and standard 8-bit RGB/RGBA strips. No UTIF.js/pako code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgTiffSplit.v1` — see [MCP.md](./MCP.md).
