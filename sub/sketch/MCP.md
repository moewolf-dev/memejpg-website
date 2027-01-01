# MCP / Browser Automation API: Photo to pencil sketch

> API version: `1.0` **Namespace:** `window.memejpgSketch.v1` **Page:** https://memejpg.com/tools/sketch

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `radius` | integer 1–16 | `4` | Gaussian radius; kernel `2r+1`, `sigma=r/2`, replicate-border clamping. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `SKETCH-1001`.

## Semantics

- Grayscale `round(Rec.709)`, inverted `255−gray`, separable Gaussian blur (replicate border), color dodge `gray×255/(255−blurredInverted)` with blend clamp 0–254 and `gray=0 → 0`.
- `alpha=0` treated as white paper 255 and output RGB cleared; visible alpha preserved byte-for-byte; output grayscale RGB, not binary edge map.
- Output sanitized PNG `<base>-sketch.png`; `getJob` result includes `sketch` report (`width`, `height`, `radius`, `sigma`, `visiblePixels`, `transparentPixels`, `minGray`, `maxGray`, `distinctGrayLevels`, `operations`, `semantics`).
- Yields every 16 rows; cancellation `SKETCH-9001`; limits `SKETCH-1004`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="sketch-file-input"]` |
| Radius | `sketch-radius` |
| Start / cancel | `sketch-process` / `sketch-cancel` |
| Result / summary / preview / download | `sketch-result` / `sketch-summary` / `sketch-preview` / `sketch-download` |
| Error / automation panel | `sketch-error` / `sketch-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="sketch-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgSketch.v1.configure({ radius: 4 }))
const started = await page.evaluate(() => window.memejpgSketch.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSketch.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="sketch-download"]')
```

## Errors

`SKETCH-1001` invalid config/dimensions, `SKETCH-1002` decode/encode failure, `SKETCH-1004` limits, `SKETCH-1006` no files, `SKETCH-429` busy, `SKETCH-9001` cancelled/unclassified.

## Upstream reference

`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` (`image-js@1.7.1`): grayscale + Gaussian blur + invert + color dodge concept only. Independent pure-TypeScript implementation; no image-js runtime dependency.
