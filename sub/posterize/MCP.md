# MCP / Browser Automation API: Posterize

> API version: `1.0` **Namespace:** `window.memejpgPosterize.v1` **Page:** https://memejpg.com/tools/posterize

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `levels` | integer 2–8 | `4` | Levels per R/G/B channel independently. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `POSTERIZE-1001`.

## Semantics

- Per-channel nearest-level quantization: `q=round(round(C*(levels-1)/255)*255/(levels-1))`; R/G/B independent.
- Alpha byte preserved exactly; `alpha=0` outputs `(0,0,0,0)` and never reads hidden RGB.
- Output sanitized opaque-or-alpha PNG `<base>-posterized.png`; `getJob` result includes `posterize` report (`width`, `height`, `levels`, `totalPixels`, `operations`, `semantics`).
- Not duotone gradient mapping, threshold/binarization or dithering. Yields every 32 rows; cancellation `POSTERIZE-9001`; limits `POSTERIZE-1004`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="posterize-file-input"]` |
| Levels | `posterize-levels` |
| Start / cancel | `posterize-process` / `posterize-cancel` |
| Result / summary / preview / download | `posterize-result` / `posterize-summary` / `posterize-preview` / `posterize-download` |
| Error / automation panel | `posterize-error` / `posterize-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="posterize-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgPosterize.v1.configure({ levels: 4 }))
const started = await page.evaluate(() => window.memejpgPosterize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPosterize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="posterize-download"]')
```

## Errors

`POSTERIZE-1001` invalid config/dimensions/levels, `POSTERIZE-1002` decode/encode failure, `POSTERIZE-1004` limits, `POSTERIZE-1006` no files, `POSTERIZE-429` busy, `POSTERIZE-9001` cancelled/unclassified.

## Upstream reference

`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (`jimp@2.3.0`): actual `image.posterize(n): this`, n rounded/clamped 2–256, nearest of evenly spaced levels, alpha unchanged. This tool restricts to 2–8, preserves alpha and clears hidden RGB at alpha=0; independent pure TypeScript, no Jimp runtime dependency.
