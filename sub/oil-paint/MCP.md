# MCP / Browser Automation API: Oil paint filter

> API version: `1.0` **Namespace:** `window.memejpgOilPaint.v1` **Page:** https://memejpg.com/tools/oil-paint

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `radius` | integer 1–8 | `2` | Square neighborhood radius in pixels. |
| `intensity` | integer 2–64 | `20` | Number of luminance buckets. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `OIL-1001`.

## Semantics

- For each center with `alpha > 0`, collect in-bounds neighbors with `alpha > 0`; `luma = round(0.2126·R + 0.7152·G + 0.0722·B)`; `bucket = min(intensity−1, floor(luma·intensity/256))`.
- Highest-count bucket wins (ties → lowest bucket index); output RGB is the rounded mean of that bucket; center alpha preserved; `alpha=0` center outputs `(0,0,0,0)` without reading hidden RGB.
- Not posterization and not median filtering. Complexity `width×height×(2r+1)² ≤ 128,000,000`; yields every 16 rows; cancellation `OIL-9001`.
- Output sanitized PNG `<base>-oil-paint.png`; `getJob` result includes `oilPaint` report (`width`, `height`, `radius`, `intensity`, `totalPixels`, `operations`, `alphaPreserved`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="oil-file-input"]` |
| Radius / buckets | `oil-radius` / `oil-intensity` |
| Start / cancel | `oil-process` / `oil-cancel` |
| Result / summary / preview / download | `oil-result` / `oil-summary` / `oil-preview` / `oil-download` |
| Error / automation panel | `oil-error` / `oil-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="oil-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgOilPaint.v1.configure({ radius: 2, intensity: 20 }))
const started = await page.evaluate(() => window.memejpgOilPaint.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgOilPaint.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="oil-download"]')
```

## Errors

`OIL-1001` invalid config/dimensions, `OIL-1002` decode/encode failure, `OIL-1004` limits, `OIL-1006` no files, `OIL-429` busy, `OIL-9001` cancelled/unclassified.

## Upstream reference

`silvia-odwyer/photon` **Apache-2.0** commit `685f5b155b36c5611c08ca678bb78ddbab3edbac` (`@silvia-odwyer/photon@0.3.3`): actual `oil(photonImage, radius, intensity)` mutates in place; Rust `photon_rs::effects::oil`. This tool is an independent pure-TypeScript implementation (Rec.709 luma, transparent/border exclusion, alpha preservation, complexity cap) with no Photon/WASM dependency.
