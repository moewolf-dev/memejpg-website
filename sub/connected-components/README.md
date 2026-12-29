# Connected Components Labeling (`/tools/connected-components`)

Label true 4-connected foreground components on one raster and download a real pseudo-color label PNG plus full JSON component statistics.

## What it does

- Choose **one** raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels, ≤50,000 provisional labels/components; larger fails `CC-1004`; no silent truncation). Working memory is bounded by these caps (input RGBA + Uint32 labels + output RGBA + component stats).
- Explicit grayscale threshold 0–255 (default 128): a pixel is foreground iff `alpha > 0` and `Math.round(0.2126R + 0.7152G + 0.0722B) >= threshold`.
- Alpha semantics are explicit:
  - `alpha = 0` is always background; hidden RGB is ignored and output is `[0,0,0,0]`.
  - Semi-transparent pixels (`1..254`) participate as foreground/background by their unweighted RGB luma (full membership, not alpha-weighted); every foreground pixel becomes an opaque label pixel.
- Fixed **4-connectivity** (up/down/left/right only): diagonal pixels are not connected; a 1-pixel-wide bridge connects regions; multiple disjoint regions get separate IDs; zero components and single pixels are supported.
- Stable IDs `1..K` follow row-major first-pixel discovery (union-find). Each component report entry has `id`, `pixels`, `left`, `top`, `width`, `height` (bounding box).
- Real output PNG `*-labeled.png`: background `[0,0,0,0]`; foreground opaque unique pseudo-color `RGB = (id * 0x9E3779B1) mod 2^24`, alpha 255. This mapping is a bijection of 24-bit color space, so distinct IDs have distinct colors (within the 50,000 label cap).
- Downloadable JSON `*-components.json`: `width`, `height`, `threshold`, `connectivity`, `totalComponents`, `foregroundPixels`, `backgroundPixels`, `components[]` and semantics. All components are included; the on-page list shows the first 200 entries and states the shown/total count explicitly.
- Row-wise async yields and cancellation (`CC-9001`) run in both labeling and stats passes.
- Errors: `CC-1001` invalid API config/pixels, `CC-1002` decode/encode, `CC-1004` file/edge/pixel/label-limit, `CC-1006` missing/wrong file count, `CC-429` busy, `CC-9001` cancelled.
- Eight UI languages and versioned API `window.memejpgConnectedComponents.v1`; fully browser-local, no upload/third-party CDN/paid service.

## Scope and limits

- This is connected-component labeling and counting, not color segmentation or object detection; no semantic classes, model, or AI inference is claimed.
- Distinct from `threshold` (#37), which outputs a binary black/white image rather than component labels/stats, and from `mask-coverage` (#93), which only summarizes whole-image alpha coverage and one bounding box rather than labeling individual foreground components. This is not a preview-only colored filter: the downloaded PNG is the real label raster and the JSON is the real component table.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0), corresponding upstream OpenCV `5.1.0` (Apache-2.0; tag `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`). The catalog entry `cv.connectedComponentsWithStats(binary, labels, stats, centroids)` corresponds to OpenCV `modules/imgproc/src/connectedcomponents.cpp` (declared in `modules/imgproc/include/opencv2/imgproc.hpp`) and `cv::connectedComponentsWithStats`. It is used only as an algorithm reference for labeling foreground and reporting per-component stats (area and bounding box). This site's threshold/luma, alpha rules, 4-connectivity stability, JS union-find, label color mapping, fixed caps and row-yield cancellation are an independent pure-JS definition. No OpenCV/opencv-js/WASM code or runtime dependency is bundled, and no third-party network dependency is introduced.

## Automation

Namespace: `window.memejpgConnectedComponents.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/connected-components.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b22.spec.ts --project=chromium
```
