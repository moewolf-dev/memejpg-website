# Mask Coverage Statistics (`/tools/mask-coverage`)

Read-only alpha statistics for one raster: exact transparent / semi-transparent / opaque pixel counts and ratios, plus a nonzero-alpha bounding box.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, ≤ 8192 px edge, ≤ 16,777,216 pixels).
- Alpha semantics: `alpha = 0` fully transparent; `1..254` semi-transparent; `255` fully opaque. Images without an alpha channel decode as all `alpha = 255` and are reported fully opaque.
- Counts and ratios: `transparentPixels`, `semiTransparentPixels`, `opaquePixels`, `nonzeroAlphaPixels` (`semi + opaque`) and `transparentRatio`, `semiTransparentRatio`, `opaqueRatio`, `nonzeroRatio` (0–1 of `totalPixels`).
- `boundingBox` is the tight integer box `{x,y,width,height}` containing every pixel with `alpha > 0`; it is `null` when every pixel is fully transparent. Top/left/right/bottom edges and uneven masks are measured directly from alpha bytes.
- Downloadable stable JSON report `${base}-mask-coverage.json` (`tool`, `version`, `file`, `width`, `height`, `totalPixels`, counts, ratios, `boundingBox`).
- Errors: `MASK-1004` file/input limit, `MASK-1002` decode/encode, `MASK-1001` invalid pixels/config, `MASK-1006` no files, `MASK-429` busy, `MASK-9001` cancelled.
- Eight UI languages, versioned API `window.memejpgMaskCoverage.v1`; fully browser-local, no upload/login/third-party requests.

## Scope and limits

- Read-only alpha coverage statistics and bounding box. It does not extract or write a grayscale alpha mask (`alpha-extract`), detect blank/solid images (`blank-detect`), mark exposure (`exposure-detect`) or modify the source image.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; GitHub tag `v5.0.0-release.1` lightweight at commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0, no `NOTICE`). Used only as semantic reference for `countNonZero(alphaMask)` and `boundingRect`; no upstream code copied and no OpenCV/WASM runtime dependency. `core/mask-coverage.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgMaskCoverage.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/mask-coverage.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b17.spec.ts --project=chromium
```
