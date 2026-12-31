# Document perspective straighten (`/tools/perspective-straighten`)

Auto-detect a document border or drag four corner handles, then apply a real inverse perspective homography and export a sanitized PNG. Catalog item **#28 文档透视拉直（含边框检测）** (`perspective-straighten`).

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels). All processing is local; no upload, telemetry, CDN, WASM or runtime dependency.
- **Automatic border detection** is an independent pure-TypeScript detector in `core/perspective-straighten.ts`: flatten source pixels over opaque white, downsample to ≤256 px, estimate the border background from the outer ring, Otsu-threshold the maximum RGB channel difference, take the largest 4-connected foreground component, compute its convex hull and collapse it to four corners. If no plausible quad exists it returns `null`; the page applies a default inset quad so the four handles remain draggable, and the API rejects auto mode with `STRAIGHTEN-1005`.
- **Four-corner fallback**: the page shows the source image with an overlay polygon and four draggable handles (`straighten-handle-0` … `straighten-handle-3`) plus an **Auto-detect border** button and output width/height fields (`0` = auto from opposite corner edge lengths). Corners are normalized `[0,1]`, clockwise from top-left: **TL, TR, BR, BL**.
- **Quad validation**: rejects non-finite/out-of-range corners or wrong count (`STRAIGHTEN-1001`), and rejects degenerate, reversed (non-clockwise), non-convex or self-intersecting quads (`STRAIGHTEN-1005`). Area must be ≥ `1e-4` normalized.
- **True inverse warping**: solves the 3×3 homography from the output rectangle to the source quad (8×8 Gaussian elimination, `h22 = 1`) and maps every output pixel center through it; pixel sampling is bilinear at source pixel centers with premultiplied alpha and edge clamping. Source `alpha=0` hidden RGB is never read; a fully transparent output pixel is cleared to `(0,0,0,0)`.
- **Output limits**: output width/height must be integers `1..4096` (or `0` auto) and `width × height ≤ 4,000,000`; operations are `outputPixels × 24 + sourcePixels ≤ 128,000,000`. Violations fail `STRAIGHTEN-1004`.
- **Output**: sanitized opaque or alpha PNG `<base>-straightened.png`; metadata stripped. Result metadata includes the resolved corners, auto-detected flag, area ratio, homography and operations.
- Deterministic, yields every 32 output rows with cancellation checks before/after (`STRAIGHTEN-9001`), source untouched.

## Errors

`STRAIGHTEN-1001` invalid config/dimensions/corners structure, `STRAIGHTEN-1002` decode/PNG encode failure, `STRAIGHTEN-1004` file/pixel/output/operation limit, `STRAIGHTEN-1005` degenerate/self-intersecting/non-convex/reversed quad or failed auto-detection, `STRAIGHTEN-1006` no files, `STRAIGHTEN-429` busy, `STRAIGHTEN-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`, package `@techstark/opencv-js@5.0.0-release.1` (compiled OpenCV.js; catalogue lists OpenCV `5.1.0` as the extra source). Actual OpenCV.js APIs are `cv.findContours(image, contours, hierarchy, mode, method)`, `cv.approxPolyDP(curve, approxCurve, epsilon, closed)`, `cv.getPerspectiveTransform(src, dst[, solveMethod])` and `cv.warpPerspective(src, dst, M, dsize[, flags[, borderMode[, borderValue]]])` — the catalogue's arrow expression omits the output `Mat`/`MatVector` arguments and is pseudocode. This tool is an independent pure-TypeScript implementation with its own detector, inverse homography and bilinear warp; it imports no OpenCV code, WASM, CDN or runtime dependency.

## Automation

Page API namespace: `window.memejpgPerspectiveStraighten.v1` — see [MCP.md](./MCP.md).
