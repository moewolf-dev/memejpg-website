# Images to PDF (`/tools/images-to-pdf`)

Print-layout ordered local images onto real A4 or Letter PDF pages in portrait or landscape, with margins, centered aspect-fit placement, explicit effective DPI and sanitized embedded JPEG images. Catalog item **#19 多张图片合并为 PDF** (`images-to-pdf`). This is a print-layout PDF writer, not a TIFF/multipage format wrapper.

## What it does

- Accepts **1–20** local rasters in picker selection order (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels per page, ≤16,000,000 total pixels, ≤80 MiB output). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `pageSize` `a4` (595.2756×841.8898 pt) or `letter` (612×792 pt), `orientation` `portrait`/`landscape` (swaps width/height), `marginMm` integer 0–50 (default 10), `quality` JPEG 0.5–1 (default 0.9). Invalid values fail `PDF-1001` at process time and `configure` keeps prior values with `warnings`.
- **Layout**: for each image the content box is page size minus margins; uniform scale `min(contentW/imgW, contentH/imgH)` fits the whole image, centered horizontally and vertically; `effectiveDpi = 72 / scale` is reported per page. Pages appear in picker selection order; the UI shows the numbered order before processing.
- **PDF structure**: classic PDF 1.4 with exact byte-offset xref table, trailer `/Size` and `/Root` only (no Info metadata), one Page object per selected image in order with `/MediaBox [0 0 W H]`, contents stream `q … cm /Im0 Do Q`, and one DCTDecode DeviceRGB 8-bit image XObject per page.
- **Transparency & metadata**: straight RGBA is composited over opaque white before JPEG encoding (`alpha=0` becomes white without reading hidden RGB); images are re-encoded, JPEG APP1–APP13/APP15/COM metadata segments are stripped, and no original metadata, filenames, scripts, links, JavaScript, Launch actions or `/AA` entries are embedded.
- **Limits/resources**: sequential decode, total pixel/memory and output byte caps, operations `pixels×8 ≤128,000,000`, yields and cancellation `PDF-9001`. Output name is fixed `images-print.pdf` (`application/pdf`); sources are untouched.

## Errors

`PDF-1001` invalid config/dimensions/layout, `PDF-1002` decode/JPEG sanitize failure, `PDF-1004` page/edge/pixel/memory/output/operation limit, `PDF-1006` no pages, `PDF-429` busy, `PDF-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `Hopding/pdf-lib` **MIT** `v1.17.1` / commit `4beebbef7a261ed0be089bb1d63a5b6e28cc488a` (package `pdf-lib@1.17.1`). Actual API concept: `PDFDocument.create()`, `embedJpg`/`embedPng`, `addPage`, `drawImage`, `save()`. This tool is an independent pure-TypeScript PDF writer that emits page/media/xref objects and embeds browser-encoded JPEG DCTDecode streams directly; no pdf-lib code, fontkit, pako, CDN or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgImagesToPdf.v1` — see [MCP.md](./MCP.md).
