# Multi-page TIFF merge (`/tools/multipage-tiff`)

Merge ordered local images into one uncompressed classic multi-page TIFF with a real IFD chain. Catalog item **#15 多张图片合并为多页 TIFF** (`tiff-merge`, delivered route `/tools/multipage-tiff`). Every selected page keeps its own dimensions, RGBA pixels and alpha byte-for-byte, and the output can be independently re-read page by page.

## What it does

- Accepts **1–12** local rasters in picker selection order (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels per page, ≤8,000,000 pixels total, ≤40 MiB output). No upload, telemetry, CDN, WASM or runtime dependency.
- **Output format**: little-endian classic TIFF (`II`, magic `42`, 32-bit offsets). Each selected image is one page with its own IFD; IFD offsets are real byte offsets linked through each IFD's `nextIFD` field, and the last page ends with `0`. Pages are written in selection order without reordering, scaling or flattening.
- **Per-page tags**: `ImageWidth (256)`, `ImageLength (257)`, `BitsPerSample (258) = [8,8,8,8]`, `Compression (259) = 1 (none)`, `PhotometricInterpretation (262) = 2 (RGB)`, `StripOffsets (273)`, `SamplesPerPixel (277) = 4`, `RowsPerStrip (278) = height`, `StripByteCounts (279) = width×height×4`, `PlanarConfiguration (284) = 1`, `ExtraSamples (338) = 2 (unassociated alpha)`. One strip per page stores the decoded RGBA bytes unchanged, so dimensions, pixel bytes and alpha are independently readable.
- **Ordering**: files are processed in the order they appear in the picker; the UI shows the numbered page order before processing. Removing or clearing files resets results.
- **Limits/memory**: at most 12 pages, 4096 px edge, 4,000,000 pixels per page, 8,000,000 total pixels (bounded decoded memory), 128,000,000 operations (`pixels×8`) and 40 MiB TIFF bytes; violations fail `TIFF-1004`. Decoding is sequential and cancellation is checked between pages, rows and strips (`TIFF-9001`). Output is `<first-base>-multipage.tiff` (`image/tiff`).
- **Not** TIFF compression (LZW/CCITT/JPEG), not multi-page TIFF splitting, not a PDF or animated format, and never modifies the source files.

## Errors

`TIFF-1001` invalid page dimensions or pixel buffer, `TIFF-1002` decode failure, `TIFF-1003` unsupported input, `TIFF-1004` page count/edge/pixel/memory/output/operation limit, `TIFF-1006` no file, `TIFF-429` busy, `TIFF-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095` (package `utif@3.1.0`). Actual API: `UTIF.encodeImage(rgba, w, h, metadata?)` returns the binary TIFF `ArrayBuffer` for one uncompressed image and `UTIF.encode(ifds)` encodes an array of IFD objects (the project notes `encode` is mainly for EXIF-style data; images use `encodeImage`). This tool is an independent pure-TypeScript classic TIFF writer that emits multi-page IFD chains directly; it does not import UTIF.js or pako, never copies upstream code and applies stricter explicit multi-page, memory and output limits.

## Automation

Page API namespace: `window.memejpgMultipageTiff.v1` — see [MCP.md](./MCP.md).
