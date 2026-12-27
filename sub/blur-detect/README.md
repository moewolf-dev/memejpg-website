# Batch Blur Detector (`/tools/blur-detect`)

Batch screen images with a reproducible Laplacian-variance sharpness indicator and export a JSON report.

## What it does

- Add up to 20 rasters (JPEG / PNG / WebP / GIF / AVIF / BMP; each ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels).
- **Consistent sampling scale:** Rec.709 luma (`0.2126R+0.7152G+0.0722B`) is area-box sampled to fit a 256 px longest edge (`sampleWidth`/`sampleHeight`, `sampleEdge: 256`), so large and small inputs are analysed on the same scale.
- **Explainable score:** over visible 3×3 neighborhoods, compute the 4-neighbor discrete Laplacian `4*Y - Y(left) - Y(right) - Y(up) - Y(down)` and report its population variance rounded to 4 decimals (`score`, `validNeighborhoods`, `algorithm: "rec709-luma-4-neighbor-laplacian-variance"`).
- **Explicit alpha semantics:** `alpha = 0` pixels are ignored for luma/Laplacian but counted in `transparentPixels`; `alpha > 0` pixels (including partial alpha) are visible. A neighborhood is valid only when its centre and four neighbors are all visible. An all-transparent image reports `kind: "transparent"`, `score: 0`, `blurred: false`.
- Configurable threshold 0–100000 (integer, default 100): a visible image is `kind: "blurred"` when `score < threshold`, otherwise `"sharp"`; threshold 0 never flags blurred.
- Results are sorted by score ascending (lowest/softest first) in the UI and report; downloads only `blur-report.json` (`threshold`, `sampleEdge`, `algorithm`, `alphaSemantics`, `notice`, summary, ranked files, failures). Sources are never modified or deleted.
- **Limitations:** the score is a relative indicator and does not guarantee human-perceived sharpness; it cannot understand intentional softness, bokeh, texture or subject intent. It is not blank detection, exposure detection or AI aesthetics scoring.

## Limits and scope

- Not a WASM/OpenCV implementation: compact pure-JS deterministic math only; no upload, login or third-party request.
- Errors: `FOCUS-1002` decode, `FOCUS-1004` file/edge/pixel limit, `FOCUS-1006` no files, `FOCUS-429` busy, `FOCUS-9001` unexpected.
- Eight UI languages, versioned page API / MCP.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1` (Apache-2.0; GitHub tag `v5.0.0-release.1` lightweight tag directly at commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`; `LICENSE` Apache-2.0, no `NOTICE`; extra source `opencv/opencv` `5.1.0` Apache-2.0; re-checked 2026-12-27). No upstream code copied and no WASM/runtime dependency; `core/blur-detect.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgBlurDetect.v1` — see [MCP.md](./MCP.md).

## Development

Shared decoding, workbench and i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/blur-detect
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b13.spec.ts --project=chromium
```
