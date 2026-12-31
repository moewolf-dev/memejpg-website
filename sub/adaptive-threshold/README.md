# Adaptive threshold for scans (`/tools/adaptive-threshold`)

Gaussian-weighted local adaptive binarization for scans with uneven illumination, with odd block size and offset validation, opaque black/white output and explicit white-background transparency. Catalog item **#90 扫描件局部自适应二值化** (`adaptive-threshold`). It is distinct from the global manual/Otsu `threshold` tool.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `blockSize` **odd** integer 3–31 (default `11`), `offset` integer −20..20 (default `2`). Even block sizes, out-of-range values and non-integers fail `ADAPTIVE-1001` at process time; `configure` keeps prior values with `warnings` (`expected-odd-integer-3-31`, `expected-integer--20-20`).
- **Grayscale & transparency**: straight RGBA is composited over opaque white per channel; `alpha=0` is treated as white `255` without reading hidden RGB. `gray = round(0.2126·Rwhite + 0.7152·Gwhite + 0.0722·Bwhite)`. Output is an **opaque** 0/255 black/white PNG (alpha always 255); source alpha categories are counted in the report.
- **Local Gaussian map**: sigma `0.3·((blockSize−1)·0.5−1)+0.8`, normalized separable Gaussian kernel, horizontal then vertical pass with **replicate-border** clamping. `threshold = localMean − offset`; output uses OpenCV `THRESH_BINARY` semantics: `gray > threshold ? 255 : 0` (strict `>`).
- **Otsu comparison**: the same grayscale is also evaluated with a global Otsu threshold; the report exposes `otsuThreshold`, `otsuBlackPixels`, `differenceFromOtsuPixels` and `differentFromOtsu`, proving the local map can differ materially on uneven illumination.
- Deterministic, yields every 16 rows with cancellation (`ADAPTIVE-9001`); complexity `width×height×(2·blockSize+6) ≤128,000,000` (`ADAPTIVE-1004`). Output is sanitized PNG `<base>-adaptive-threshold.png`.

## Errors

`ADAPTIVE-1001` invalid config/dimensions/blockSize/offset, `ADAPTIVE-1002` decode/PNG encode failure, `ADAPTIVE-1004` file/pixel/complexity limit, `ADAPTIVE-1006` no file, `ADAPTIVE-429` busy, `ADAPTIVE-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (package `@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`). Actual API: `cv.adaptiveThreshold(gray, dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, blockSize, C)` with odd blockSize > 1 and double C; the catalogue shorthand matches the concept, while this tool uses integer offset validation, white-over transparency and an explicit complexity cap. Independent pure-TypeScript implementation; no OpenCV/WASM/CDN/runtime dependency.

## Automation

Page API namespace: `window.memejpgAdaptiveThreshold.v1` — see [MCP.md](./MCP.md).
