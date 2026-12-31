# MCP / Browser Automation API: Adaptive threshold for scans

> API version: `1.0` **Namespace:** `window.memejpgAdaptiveThreshold.v1` **Page:** https://memejpg.com/tools/adaptive-threshold

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `blockSize` | odd integer 3–31 | `11` | Gaussian local window; even values rejected. |
| `offset` | integer −20..20 | `2` | Subtracted from local mean: `threshold = localMean − offset`. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `ADAPTIVE-1001`.

## Semantics

- Straight RGBA composited over white; `alpha=0` treated as white 255 without reading hidden RGB; grayscale rounded Rec.709; output opaque 0/255 black/white PNG (alpha 255).
- Gaussian kernel `sigma=0.3·((blockSize−1)·0.5−1)+0.8`, normalized separable horizontal/vertical passes with replicate-border clamping; `threshold=localMean−offset`; `gray > threshold ? 255 : 0`.
- Reports global Otsu threshold and differing pixel count; distinct from the global manual/Otsu `threshold` tool.
- Complexity `width×height×(2·blockSize+6) ≤128,000,000`; yields every 16 rows; cancellation `ADAPTIVE-9001`.
- Output sanitized PNG `<base>-adaptive-threshold.png`; `getJob` result includes `adaptive` report (`blockSize`, `offset`, `sigma`, `blackPixels`, `whitePixels`, `transparentPixels`, `otsuThreshold`, `otsuBlackPixels`, `differenceFromOtsuPixels`, `differentFromOtsu`, `operations`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="adaptive-file-input"]` |
| Block size / offset | `adaptive-block` / `adaptive-offset` |
| Start / cancel | `adaptive-process` / `adaptive-cancel` |
| Result / summary / Otsu comparison / preview / download | `adaptive-result` / `adaptive-summary` / `adaptive-otsu` / `adaptive-preview` / `adaptive-download` |
| Error / automation panel | `adaptive-error` / `adaptive-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="adaptive-file-input"]', './scan.png')
await page.evaluate(() => window.memejpgAdaptiveThreshold.v1.configure({ blockSize: 11, offset: 2 }))
const started = await page.evaluate(() => window.memejpgAdaptiveThreshold.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAdaptiveThreshold.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="adaptive-download"]')
```

## Errors

`ADAPTIVE-1001` invalid config/dimensions/blockSize/offset, `ADAPTIVE-1002` decode/encode failure, `ADAPTIVE-1004` limits, `ADAPTIVE-1006` no files, `ADAPTIVE-429` busy, `ADAPTIVE-9001` cancelled/unclassified.

## Upstream reference

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (`@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`): `cv.adaptiveThreshold(gray, dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, blockSize, C)` concept only. Independent pure-TypeScript implementation; no OpenCV/WASM runtime dependency.
