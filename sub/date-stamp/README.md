# Photo date stamp watermark (`/tools/date-stamp`)

Stamp each JPEG photo with its **real EXIF `DateTimeOriginal` shooting date** (or an explicitly confirmed manual fallback), apply EXIF orientation, strip all metadata and re-encode JPEG. Catalog item **#71 照片日期戳水印** (`date-stamp`). Distinct from the generic `watermark` tool and from `exif-rename`. No upload, telemetry, CDN, WASM or third-party runtime dependency.

## What it does

- Accepts one or more JPEG photos (`.jpg/.jpeg`, up to 20 files, ≤64 MiB each, ≤4096 px edge / ≤4,000,000 pixels). Non-JPEG input is rejected (`DATESTAMP-1003`).
- **Real EXIF date only**: independent JPEG/TIFF/EXIF reader extracts the EXIF IFD `DateTimeOriginal` tag and strictly validates `YYYY:MM:DD HH:MM:SS` format and real calendar date/time (including leap years). There is no fallback to `CreateDate`, `DateTime`, file mtime or current date, and no timezone conversion or guessing.
- **Explicit manual fallback**: if `DateTimeOriginal` is missing or invalid, processing fails with `DATESTAMP-1008` unless both `manualDate` (`YYYY-MM-DD`, or `YYYY:MM:DD` normalized) is valid and `confirmManualDate` is `true`; each result reports `dateSource: "exif"` or `"manual-confirmed"`.
- **Orientation**: reads EXIF Orientation 1–8 and applies it to pixels before stamping/drawing (with browser auto-orientation detection for 5–8).
- **Visible stamp**: renders the calendar date `YYYY-MM-DD` using a built-in 3×5 bitmap font (only digits/hyphen), white/configured fill plus a black outline for contrast, configurable `position` (four corners), `fontSize` 8–128 (auto-shrinks to fit), `color` `#rgb/#rrggbb`, `opacity` 10–100, `quality` 50–100. The stamp is composited into real pixels; results report bounding box, scale, stamped/outline/changed pixel counts.
- **Metadata removal**: pixels are re-encoded to JPEG via canvas and all EXIF/XMP/IPTC/ICC/comments are stripped by JPEG segment filtering. Output is opaque JPEG with no metadata.
- **Batch & names**: selection order preserved; duplicate source names are made unique (`-datestamp.jpg`, `-datestamp (1).jpg`, …); each result can be downloaded independently and the whole batch as a store-only ZIP.
- **Worker**: stamping runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; decode/JPEG encode are local browser operations.
- Report includes date source/status/raw EXIF date/shown date, orientation/rotated, config echo, bbox, pixel counts, metadata removed flag and segment count, output dimensions/bytes and semantics.

## Errors

`DATESTAMP-1001` invalid config/argument/unsupported stamp text, `DATESTAMP-1002` decode/pixel buffer failure, `DATESTAMP-1003` non-JPEG/unsupported input, `DATESTAMP-1004` file/edge/pixel/output/image-too-small limit, `DATESTAMP-1006` no files, `DATESTAMP-1008` missing/invalid EXIF date without confirmed manual fallback, `DATESTAMP-429` busy, `DATESTAMP-9001` cancelled/unclassified worker failure.

## Limitations

- JPEG only (no PNG/WebP/HEIC EXIF). Only `DateTimeOriginal` is read; dates written only in XMP or other tags are treated as missing.
- JPEG re-encoding is lossy (quality configurable, default 92) and removes all metadata including color profiles.
- Very small images that cannot fit the 3×5 date at 1× scale are rejected (`DATESTAMP-1004`).
- The bitmap font supports only digits and hyphen, so the displayed date is `YYYY-MM-DD` (no time/timezone suffix).

## Upstream reference

Catalogue pins: `MikeKovarik/exifr` — `exifr@7.1.3` **MIT**, tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`, entry concept `exifr.parse(file, ["DateTimeOriginal", "CreateDate"])`; `TechStark/opencv-js` — `@techstark/opencv-js@5.0.0-release.1` **Apache-2.0**, tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (OpenCV `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`), entry concept `cv.putText + cv.addWeighted`. This tool is an independent pure-TypeScript EXIF/date reader, bitmap-font stamp compositor and metadata stripper; it imports no exifr/OpenCV code and ships no WASM/dependency.

## Automation

Page API namespace: `window.memejpgDateStamp.v1` — see [MCP.md](./MCP.md).
