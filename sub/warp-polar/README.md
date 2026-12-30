# Polar coordinate warp (`/tools/warp-polar`)

Transform one raster image from Cartesian coordinates into a linear polar image where the output x axis is radius and the y axis is angle. All processing stays in the browser.

## What it does

- Catalog item **#31 图片极坐标变换** (`warp-polar`); distinct from rotation, crop, channel operations and the Color Tone editor.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤8192 px edge, ≤16,777,216 input pixels) and decodes it locally.
- Output is a sanitized PNG (metadata stripped). Output size defaults to **256×128**; `outWidth`/`outHeight` are integers 1–2048 with at most **1,000,000** output pixels/operations (`POLAR-1004` if exceeded).
- **Coordinate contract**:
  - Source pixel centers are integer `(x, y)`, `0 ≤ x < W`, `0 ≤ y < H`.
  - Center is `(centerX / 100 × (W − 1), centerY / 100 × (H − 1))`, default `50%, 50%`; both percentages are finite 0–100.
  - Maximum radius is `(min(W, H) − 1) / 2` source pixels from the center.
  - Output pixel `(x, y)` samples radius `r = x / (outWidth − 1) × maxRadius` (left→right, 0→max radius) and angle `θ = y / outHeight × 2π` (top→bottom).
  - **0° starts at +X (right)** and increases **clockwise toward +Y** in screen coordinates (y down): top row = right, ¼ row = down, ½ row = left, ¾ row = up.
  - Source coordinate is `(cx + r cos θ, cy + r sin θ)` using nearest-neighbor rounding.
  - Out-of-bounds samples and sampled `alpha = 0` pixels become transparent `(0,0,0,0)`; hidden RGB under alpha 0 is cleared. Visible RGB and alpha are copied unchanged (partial alpha preserved).
- Deterministic, yields between row blocks and supports cancellation (`POLAR-9001`). Source files are never modified, uploaded or sent to a CDN/telemetry endpoint.

## Errors

`POLAR-1001` invalid input/config, `POLAR-1002` decode/PNG encode failure, `POLAR-1004` file/input/output limit, `POLAR-1006` no files, `POLAR-429` busy, `POLAR-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` Apache-2.0 `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (corresponding OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`), entry `cv.warpPolar(src, dst, center, maxRadius, flags)` used only as algorithm-semantics reference. This tool is an independent pure-TypeScript implementation; no OpenCV code, opencv-js, WASM, CDN or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgWarpPolar.v1` — see [MCP.md](./MCP.md).
