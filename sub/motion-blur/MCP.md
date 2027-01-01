# MCP / Browser Automation API: Motion blur

> API version: `1.0` **Namespace:** `window.memejpgMotionBlur.v1` **Page:** https://memejpg.com/tools/motion-blur

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `angle` | number 0–180 | `0` | 0° horizontal, 90° vertical; clockwise in y-down image coordinates. |
| `length` | integer 1–64 | `9` | Equal-weight linear kernel taps; length 1 identity for visible RGBA. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `MOTION-1001`.

## Semantics

- Linear taps at offsets `-(length-1)/2 .. +(length-1)/2` along `(cos angle, sin angle)`, bilinear sampling, replicate-border clamp.
- Premultiplied RGBA sampling, hidden RGB at `alpha=0` never read, output unpremultiplied, `alpha=0` clears RGB.
- Not a region blur; not a secure privacy redaction tool. Complexity `width×height×length×4 ≤128,000,000`; yields every 16 rows; cancellation `MOTION-9001`.
- Output sanitized PNG `<base>-motion-blur.png`; `getJob` result includes `motion` report (`width`, `height`, `angle`, `length`, `totalPixels`, `operations`, `premultipliedAlpha`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="motion-file-input"]` |
| Angle / length | `motion-angle` / `motion-length` |
| Start / cancel | `motion-process` / `motion-cancel` |
| Result / summary / preview / download | `motion-result` / `motion-summary` / `motion-preview` / `motion-download` |
| Error / automation panel | `motion-error` / `motion-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="motion-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgMotionBlur.v1.configure({ angle: 0, length: 9 }))
const started = await page.evaluate(() => window.memejpgMotionBlur.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMotionBlur.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="motion-download"]')
```

## Errors

`MOTION-1001` invalid config/dimensions, `MOTION-1002` decode/encode failure, `MOTION-1004` limits, `MOTION-1006` no files, `MOTION-429` busy, `MOTION-9001` cancelled/unclassified.

## Upstream reference

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (`@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`): `cv.filter2D(src, dst, -1, kernel)` with linear motion PSF concept only. Independent pure-TypeScript implementation; no OpenCV/WASM runtime dependency.
