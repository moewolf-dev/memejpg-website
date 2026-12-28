# Rotate & Expand (`/tools/rotate-expand`)

Rotate one image by any finite angle clockwise or counterclockwise and expand the canvas to a transparent bounding box.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, source ≤ 8192 px edge / 16,777,216 pixels).
- Config `{ angle }` in degrees (default `0`; finite, positive clockwise, negative counterclockwise). UI number input `rotate-angle`.
- Output canvas is the tight axis-aligned bounding box of the rotated image (`ceil` width/height, minimum 1×1), capped at 8192 px edge / 16,777,216 pixels; expansion over limits fails `ROTATE-1004`.
- Nearest-neighbor inverse pixel-center mapping; exact pixel/alpha copies for 0°/90°/180°/270°; expanded corners are transparent `[0,0,0,0]`; fully transparent and semi-transparent source pixels are preserved as copied (no hidden-RGB lossless claim for browser PNG encoding at alpha=0).
- Output is metadata-stripped PNG `${base}-rotated.png`; job metadata includes `sourceWidth`, `sourceHeight`, `width`, `height`, `angle`, `background: 'transparent'`, `interpolation: 'nearest-neighbor'`, `mappedPixels`, `backgroundPixels`.
- Errors: `ROTATE-1004` file/output limit, `ROTATE-1001` invalid pixels/config, `ROTATE-1002` decode/encode, `ROTATE-1006` no files, `ROTATE-429` busy, `ROTATE-9001` cancelled.
- Eight UI languages, versioned API `window.memejpgRotateExpand.v1`; fully browser-local, no upload/login/third-party requests.

## Scope and limits

- Arbitrary finite-angle rotation with canvas expansion and transparent background. Not a mirror/flip (`batch-flip`), crop (`percent-crop`/`circle-crop`), resize, straighten/deskew, perspective correction or watermark rotation.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; GitHub tag `v5.0.0-release.1` lightweight at commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0, no `NOTICE`). No upstream code copied and no OpenCV/WASM runtime dependency; `core/rotate-expand.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgRotateExpand.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/rotate-expand.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b16.spec.ts --project=chromium
```
