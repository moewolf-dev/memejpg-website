# Auto deskew scan (`/tools/deskew`)

Estimate the skew of scanned text lines, report direction and confidence, and apply a real expanded-canvas affine correction. Blank or low-confidence pages fail explicitly so the user can switch to a manual angle. Catalog item **#29 扫描件自动纠偏** (`deskew`), distinct from arbitrary manual rotation (`rotate-expand`) and four-corner perspective straightening (`perspective-straighten`).

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `auto` boolean (default `true`), manual `angle` in degrees −45..45 (default `0`), `background` `#rrggbb` opaque canvas fill (default `#ffffff`).
- **Direction convention**: positive `skewAngle` means text baselines slope **downward to the right (clockwise)**; `correctionAngle = -skewAngle` and correction rotates the opposite way. Reports include `skewDirection`/`correctionDirection`, `confidence` (0–1) and `mode` (`auto`/`manual`).
- **Auto estimator** (`core/deskew.ts`, independent pure TypeScript):
  1. Flatten source over white and downsample to ≤480 px; convert to rounded Rec.709-like grayscale; Otsu threshold dark ink. Blank/low-contrast pages (range <24) and insufficient/overfull ink are rejected.
  2. Evaluate horizontal projection-profile variance for candidate text skew angles −20°..+20° in 0.5° steps (`y' = y cosθ − x sinθ`), refine the peak parabolically, and compute confidence from the separation between the best score and the best score at least 1° away.
  3. If confidence is below `0.15`, ink is insufficient, or the peak is at the search boundary, auto mode fails `DESKEW-1005` with a message to set `auto=false` and provide a manual angle. No silent zero-angle pass.
- **Manual fallback**: `auto=false` uses `config.angle` directly (confidence 1, mode manual); works even on blank pages.
- **Affine correction**: rotates around the source center by `-skewAngle`, expands the canvas to the rotated bounding box (capped 4096 px / 4,000,000 px), samples bilinearly over the source flattened over the configured opaque background; `alpha=0` hidden RGB is never read. Output is sanitized opaque PNG `<base>-deskewed.png`.
- **Limits/operations**: output pixels ≤4,000,000; operations `outputPixels×16 + sourcePixels + samplePixels×84 ≤128,000,000` (`DESKEW-1004`). Yields during angle search/rows; cancellation `DESKEW-9001`; source untouched.

## Errors

`DESKEW-1001` invalid config/dimensions/angle/background, `DESKEW-1002` decode/PNG failure, `DESKEW-1004` file/pixel/operation limit, `DESKEW-1005` blank/low-contrast/insufficient-text/low-confidence/out-of-range auto estimate (manual fallback required), `DESKEW-1006` no file, `DESKEW-429` busy, `DESKEW-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (package `@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`). Actual OpenCV.js APIs are `cv.minAreaRect(points)` returning a `RotatedRect` (center/size/angle), `cv.getRotationMatrix2D(center, angle, scale)` returning a `Mat`, and `cv.warpAffine(src, dst, M, dsize[, flags[, borderMode[, borderValue]]])`; the catalogue shorthand `cv.minAreaRect / cv.getRotationMatrix2D / cv.warpAffine` omits the output `Mat`/destination arguments and is pseudocode. This tool is an independent pure-TypeScript projection-profile estimator and affine bilinear warp; no OpenCV code, WASM, CDN or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgDeskew.v1` — see [MCP.md](./MCP.md).
