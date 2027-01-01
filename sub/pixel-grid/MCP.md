# MCP / Browser Automation API: Pixel grid preview

> API version: `1.0` **Namespace:** `window.memejpgPixelGrid.v1` **Page:** https://memejpg.com/tools/pixel-grid

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 source pixels.
- Output: ruler-aligned grid RGBA PNG, ≤4096 px edge, ≤4,000,000 output pixels, ≤64 MiB.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `scale` | integer 4–64 | `16` | Output pixels per source pixel cell. |
| `labelEvery` | integer 1–16 | `1` | Source-pixel interval for ruler labels and major grid lines. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `PGRID-1001`.

## Semantics

- Output `(28+width*scale) × (28+height*scale)` with 28 px top/left rulers, aligned scale×scale cells, checkerboard compositing for alpha, grid lines and 5×7 coordinate digit labels; opaque RGBA PNG colorType6 with no metadata.
- Interactive preview reports original source `x,y` and `RGBA(r,g,b,a)` for pointer position; not plain upscale or nine-grid slicing.
- Render/PNG encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits source/output edge/pixels, ops 128,000,000, output 64 MiB.
- Result `<base>-pixel-grid.png`; `getJob` result includes `pixelGrid` report (`sourceWidth`, `sourceHeight`, `scale`, `labelEvery`, `rulerPx`, `outputWidth`, `outputHeight`, `sourcePixels`, `transparentSourcePixels`, `totalOutputPixels`, `operations`, `outputBytes`, `semantics`); cancellation/worker failure `PGRID-9001`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="pgrid-file-input"]` |
| Scale / label interval | `pgrid-scale` / `pgrid-label-every` |
| Start / cancel | `pgrid-process` / `pgrid-cancel` |
| Result / summary / preview / inspector / download | `pgrid-result` / `pgrid-summary` / `pgrid-preview` / `pgrid-inspect` / `pgrid-download` |
| Error / automation panel | `pgrid-error` / `pgrid-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="pgrid-file-input"]', './pixels.png')
await page.evaluate(() => window.memejpgPixelGrid.v1.configure({ scale: 16, labelEvery: 1 }))
const started = await page.evaluate(() => window.memejpgPixelGrid.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPixelGrid.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="pgrid-download"]')
```

## Errors

`PGRID-1001` invalid config/dimensions, `PGRID-1002` decode/encode failure, `PGRID-1004` limits, `PGRID-1006` no files, `PGRID-429` busy, `PGRID-9001` cancelled/unclassified/worker failure.

## Upstream reference

`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` (`image-js@1.7.1`): `drawLineOnImage` grid + nearest-neighbor upscale concept only. Independent pure-TypeScript rasterizer/inspector; no image-js runtime dependency.
