# Calibrated Scale Measure (`/tools/scale-measure`)

Measure line segments on an image after calibrating with a known reference line and real-world unit.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels).
- Click two points on the source preview to define the reference line (`Reference line` mode), then click pairs of points to add measurement segments (`Measure line` mode). Display scaling does not affect results: clicks map through the rendered image rect to natural pixel coordinates.
- Config contains `reference: {x1,y1,x2,y2}`, `unitLength > 0`, `unit` (`^[A-Za-z]{1,8}$`, e.g. `mm`, `cm`, `in`), and 1–20 `segments: [{name?, x1,y1,x2,y2}]`.
- Calculations are pure image-pixel geometry: `referencePixelLength = hypot(dx, dy)`, `unitsPerPixel = unitLength / referencePixelLength`, each segment `pixelLength = hypot(dx, dy)`, `length = round6(pixelLength * unitsPerPixel)`. Viewport size, CSS zoom/resize and device pixel ratio are not inputs, so they cannot change values.
- Rejects zero-length reference (`SCALE-1011`), zero-length measurement segment (`SCALE-1011`), invalid unit/unitLength/no segments (`SCALE-1011`), out-of-image coordinates (`SCALE-1009`), oversized files (`SCALE-1004`), decode errors (`SCALE-1002`), no files (`SCALE-1006`) and busy (`SCALE-429`).
- Downloads only JSON report `${base}-scale.json` with tool/version, natural image width/height, unit/unitLength, reference line+pixel length, `unitsPerPixel`, measurements (`pixelLength` + calibrated `length`), `deviceIndependent: true` and explicit assumption string.
- Eight UI languages, versioned page API / MCP; fully local, no upload/login/third-party requests.

## Important limitation

- **Planar image measurement only; no perspective or non-planar correction.** Results depend on how accurately the user places the reference line and assumes the measured segments lie in the image plane; oblique camera perspective, lens distortion, curved surfaces and calibrations against a non-planar object are not corrected. It is not geo-location or photogrammetry.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; GitHub tag `v5.0.0-release.1` lightweight tag directly at commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0, no `NOTICE`; extra source `opencv/opencv` `5.1.0` Apache-2.0; re-checked 2026-12-27). No upstream code copied and no runtime/WASM dependency; `core/scale-measure.ts` is an independent Euclidean-distance implementation.

## Automation

Namespace: `window.memejpgScaleMeasure.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/scale-measure
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b14.spec.ts --project=chromium
```
