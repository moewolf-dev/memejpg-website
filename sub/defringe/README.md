# Transparent edge defringe (`/tools/defringe`)

Clean colored/white fringes on semi-transparent edges by replacing their RGB with the mean color of trusted opaque foreground neighbors, while preserving alpha, geometry and every opaque pixel. All processing stays in the browser.

## What it does

- Catalog item **#64 透明边缘去色溢** (`defringe`); distinct from `chroma-key` (manual key transparency), `flatten-background`, `color-replace` and `alpha-mask`. It does not cut out subjects or change transparency.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels, ≤64,000,000 window-neighbor operations) and decodes locally.
- **Trusted-neighbor contract**:
  - Only pixels with **`alpha = 255`** are trusted foreground neighbors. Transparent (`alpha = 0`) and semi-transparent pixels never supply color.
  - `radius` is an integer 1–8 px (default `1`) defining a clipped square Chebyshev window `(2r+1) × (2r+1)` (no wrap; edges clipped to image bounds).
  - For each semi-transparent pixel (`0 < alpha < 255`), count opaque neighbors in that window (the center cannot be opaque). If at least one exists, set its RGB to the arithmetic mean of the neighbors' unassociated R, G and B, each rounded with `Math.round`; keep its alpha byte unchanged.
  - If no opaque neighbor exists, **do not fabricate color**: keep the original RGB and alpha unchanged and count the pixel as unresolved.
  - `alpha = 255` pixels are copied byte-for-byte (opaque regions never change). `alpha = 0` pixels output `(0,0,0,0)`, clearing hidden RGB.
  - Geometry (dimensions, positions, alpha channel) is unchanged; partial alpha is never premultiplied or scaled.
- **Before/after comparison**: the page shows the original image and the processed result side by side (stacked on narrow screens) using local object URLs; output is a sanitized PNG named `<base>-defringed.png` (metadata stripped).
- Deterministic, yields every 16 rows (cancellable `DEFRINGE-9001`), source untouched, no upload/telemetry/CDN/script execution.

## Errors

`DEFRINGE-1001` invalid config/dimensions/pixels, `DEFRINGE-1002` decode/PNG encode failure, `DEFRINGE-1004` file/dimension/pixel/operation limit, `DEFRINGE-1006` no files, `DEFRINGE-429` busy, `DEFRINGE-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`, package `@techstark/opencv-js@5.0.0-release.1`; catalogue entry `cv.dilate / cv.erode` + `cv.GaussianBlur` was used only as a high-level edge-cleanup reference. This tool is an independent pure-TypeScript trusted-opaque-neighbor mean implementation in `core/defringe.ts`; no OpenCV code, opencv-js, WASM, CDN or runtime dependency is imported. Unlike morphological/Gaussian approaches it never invents color without an opaque neighbor.

## Automation

Page API namespace: `window.memejpgDefringe.v1` — see [MCP.md](./MCP.md).
