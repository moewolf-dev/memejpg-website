# MCP / Browser Automation API: Document Perspective Straighten

> API version: `1.0` **Namespace:** `window.memejpgPerspectiveStraighten.v1` **Page:** https://memejpg.com/tools/perspective-straighten

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels. Output PNG ≤4096 px edge, ≤4,000,000 pixels, ≤128,000,000 operations (`outputPixels × 24 + sourcePixels`).

## Configuration

`configure(partial)` / `process({ config })` accept a partial object:

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `corners` | 4 `{x,y}` points in `[0,1]` or `null` | `null` | Clockwise TL, TR, BR, BL; must be strictly convex, non-self-intersecting, area ≥ `1e-4`. `null` = auto-detect at process time; detection failure throws `STRAIGHTEN-1005`. |
| `outputWidth` | integer 0–4096 | `0` | `0` = derive from opposite corner edge lengths. |
| `outputHeight` | integer 0–4096 | `0` | `0` = derive from opposite corner edge lengths. |

`configure` keeps the previous value for invalid fields and returns `warnings`; `process` throws `STRAIGHTEN-1001` for invalid shape/ranges, or `STRAIGHTEN-1005` for geometry/auto-detection failure.

## Semantics

- Auto-detect: flatten over white, downsample ≤256 px, border background, Otsu max-channel difference, largest 4-connected component, convex hull collapsed to 4 corners. UI falls back to default inset corners `(0.05,0.05)…(0.95,0.95)` for dragging.
- Quad: normalized corners map to source continuous edge coordinates `(x*width, y*height)`; output rectangle corners map through the inverse homography to the source quad; bilinear sampling at pixel centers with premultiplied alpha and edge clamp; `alpha=0` hidden RGB never read and transparent output cleared to `(0,0,0,0)`.
- Output: sanitized PNG `<base>-straightened.png`; `getJob` result includes `straighten` report (`sourceWidth`, `sourceHeight`, `width`, `height`, `corners`, `autoDetected`, `areaRatio`, `operations`, `homography`, `semantics`).
- Yields every 32 output rows with cancellation (`STRAIGHTEN-9001`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| Single file input | `[data-testid="straighten-file-input"]` |
| Auto-detect / status | `straighten-auto` / `straighten-detect-status` |
| Drag handles | `straighten-handle-0` … `straighten-handle-3` |
| Output width / height | `straighten-output-width` / `straighten-output-height` |
| Start / cancel | `straighten-process` / `straighten-cancel` |
| Result / summary / preview / download | `straighten-result` / `straighten-summary` / `straighten-preview` / `straighten-download` |
| Error / automation panel | `straighten-error` / `straighten-automation-open` |

## Errors

`STRAIGHTEN-1001` invalid config/dimensions, `STRAIGHTEN-1002` decode or PNG failure, `STRAIGHTEN-1004` limits, `STRAIGHTEN-1005` degenerate/self-intersecting/non-convex/reversed quad or auto-detect failure, `STRAIGHTEN-1006` no files, `STRAIGHTEN-429` busy, `STRAIGHTEN-9001` cancelled or unclassified.

## Upstream reference

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (`@techstark/opencv-js@5.0.0-release.1`); actual APIs are `cv.findContours(image, contours, hierarchy, mode, method)`, `cv.approxPolyDP(curve, approxCurve, epsilon, closed)`, `cv.getPerspectiveTransform(src, dst[, solveMethod])`, `cv.warpPerspective(src, dst, M, dsize[, flags[, borderMode[, borderValue]]])`. The catalogue arrow expression is pseudocode; this implementation is independent pure TypeScript with no OpenCV/WASM runtime dependency.
